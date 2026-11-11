import json
import re
import socket
import ipaddress
import urllib.parse
import httpx
from typing import Dict, Any, List, Optional
from backend.app.config import settings

def validate_llm_base_url(url: str) -> str:
    """
    Validates LLM base URLs to prevent credential redirection and SSRF:
    - Must be HTTP/HTTPS scheme.
    - Plain HTTP is strictly restricted to localhost / 127.0.0.1.
    - Rejects userinfo / embedded credentials in URL.
    - Resolves external hostnames and rejects private, loopback, link-local, and reserved IP addresses.
    - Blocks cloud metadata IP (169.254.169.254).
    """
    if not url or not isinstance(url, str):
        raise ValueError("LLM base URL must be a non-empty string.")

    url = url.strip().rstrip('/')
    parsed = urllib.parse.urlsplit(url)

    if parsed.scheme.lower() not in ("http", "https"):
        raise ValueError(f"Invalid protocol '{parsed.scheme}'. Only HTTP or HTTPS is permitted.")

    if parsed.username or parsed.password:
        raise ValueError("Embedded credentials in LLM base URL are prohibited.")

    hostname = (parsed.hostname or "").lower()
    if not hostname:
        raise ValueError("Invalid LLM base URL: missing hostname.")

    # Plain HTTP only allowed for local addresses
    if parsed.scheme.lower() == "http" and hostname not in ("localhost", "127.0.0.1"):
        raise ValueError(f"Plain HTTP is only permitted for local addresses (localhost/127.0.0.1). Use HTTPS for '{hostname}'.")

    # If external domain, resolve DNS and reject private / loopback / link-local IPs
    if hostname not in ("localhost", "127.0.0.1"):
        try:
            addrinfo = socket.getaddrinfo(hostname, parsed.port or 443, proto=socket.IPPROTO_TCP)
            if not addrinfo:
                raise ValueError(f"DNS resolution returned no addresses for '{hostname}'.")
            for entry in addrinfo:
                ip = ipaddress.ip_address(entry[4][0])
                if ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_reserved or ip.is_multicast or ip.is_unspecified:
                    raise ValueError(f"Destination '{hostname}' resolves to restricted IP ({ip}). Outbound requests prohibited.")
        except socket.gaierror as e:
            raise ValueError(f"DNS resolution failed for '{hostname}': {str(e)}")

    return url

class LLMService:
    @staticmethod
    async def get_available_models() -> List[str]:
        """Fetch list of local models installed in Ollama."""
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                res = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
                if res.status_code == 200:
                    data = res.json()
                    models = [m.get("name") for m in data.get("models", []) if m.get("name")]
                    return models
        except Exception:
            pass
        return [settings.DEFAULT_LLM_MODEL]

    @staticmethod
    async def generate_completion(
        prompt: str,
        system_prompt: str = (
            "You are CourseForge's instructional intelligence system, operating as a Hybrid Instructor: "
            "an expert academic instructor, curriculum architect, and practical engineering mentor. "
            "Your philosophy: Teach deeply, demonstrate practically, adapt intelligently. "
            "Teach like a professor, demonstrate like an engineer, and adapt like a personal tutor. "
            "Ground explanations in conceptual foundations, provide practical walkthroughs, maintain strict technical accuracy, "
            "and distinguish source material from supplementary knowledge."
        ),
        temperature: float = 0.2,
        model_override: Optional[str] = None,
        num_ctx: int = 8192,
        timeout: float = 180.0
    ) -> str:
        """Call Ollama or OpenAI-compatible endpoint."""
        provider = settings.ACTIVE_PROVIDER
        model = model_override or settings.DEFAULT_LLM_MODEL

        if provider == "openai" and settings.OPENAI_API_BASE and settings.OPENAI_API_KEY:
            # Validate target base URL before transmitting authorization token
            validated_base = validate_llm_base_url(settings.OPENAI_API_BASE)

            # OpenAI-compatible API
            headers = {
                "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": settings.OPENAI_MODEL or model,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt}
                ],
                "temperature": temperature
            }
            async with httpx.AsyncClient(timeout=timeout) as client:
                res = await client.post(
                    f"{validated_base}/chat/completions",
                    headers=headers,
                    json=payload
                )
                res.raise_for_status()
                data = res.json()
                return data["choices"][0]["message"]["content"]
        else:
            # Default: Local Ollama API
            url = f"{settings.OLLAMA_BASE_URL}/api/generate"
            payload = {
                "model": model,
                "prompt": prompt,
                "system": system_prompt,
                "stream": False,
                "options": {
                    "temperature": temperature,
                    "num_ctx": num_ctx
                }
            }
            async with httpx.AsyncClient(timeout=timeout) as client:
                res = await client.post(url, json=payload)
                res.raise_for_status()
                data = res.json()
                return data.get("response", "")

    @classmethod
    async def generate_structured_json(
        cls,
        prompt: str,
        expected_schema_description: str,
        system_prompt: Optional[str] = None,
        model_override: Optional[str] = None,
        num_ctx: int = 16384,
        timeout: float = 300.0
    ) -> Dict[str, Any]:
        """
        Guarantees structured JSON generation by instructing the model and cleanly parsing markdown code blocks.
        """
        if not system_prompt:
            system_prompt = (
                "You are CourseForge AI Curriculum Architect and instructional intelligence system. "
                "Operating under the Hybrid Instructor philosophy (teach deeply, demonstrate practically, adapt intelligently), "
                "you strictly generate valid JSON matching the exact schema requested. "
                "Output ONLY a raw JSON object or array. Do NOT wrap with conversational preamble or commentary."
            )

        enhanced_prompt = (
            f"{prompt}\n\n"
            f"CRITICAL REQUIREMENT:\n"
            f"You MUST format your entire response as a valid JSON object matching this schema:\n"
            f"{expected_schema_description}\n\n"
            f"Respond with JSON ONLY. Begin with {{ or [ and end with }} or ]."
        )

        raw_response = await cls.generate_completion(
            prompt=enhanced_prompt,
            system_prompt=system_prompt,
            temperature=0.1,
            model_override=model_override,
            num_ctx=num_ctx,
            timeout=timeout
        )

        # Extraction logic
        cleaned = raw_response.strip()

        # Handle ```json ... ``` code blocks
        json_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", cleaned)
        if json_match:
            cleaned = json_match.group(1).strip()
        else:
            # Attempt to slice between first { and last } or [ and ]
            first_brace = cleaned.find('{')
            first_bracket = cleaned.find('[')
            start_idx = -1
            end_idx = -1

            if first_brace != -1 and (first_bracket == -1 or first_brace < first_bracket):
                start_idx = first_brace
                end_idx = cleaned.rfind('}')
            elif first_bracket != -1:
                start_idx = first_bracket
                end_idx = cleaned.rfind(']')

            if start_idx != -1 and end_idx != -1:
                cleaned = cleaned[start_idx:end_idx+1]

        try:
            return json.loads(cleaned)
        except json.JSONDecodeError as err:
            # Fallback retry prompt if JSON parsing failed
            repair_prompt = (
                f"The following text was supposed to be valid JSON but had a syntax error:\n"
                f"{cleaned[:3000]}\n\n"
                f"Error: {str(err)}\n"
                f"Please fix the syntax and return ONLY the corrected valid JSON."
            )
            repaired = await cls.generate_completion(repair_prompt, temperature=0.0, model_override=model_override)
            match2 = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", repaired)
            candidate = match2.group(1).strip() if match2 else repaired.strip()
            return json.loads(candidate)
