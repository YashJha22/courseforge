import json
import re
import httpx
from typing import Dict, Any, List, Optional
from backend.app.config import settings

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
        system_prompt: str = "You are CourseForge, an expert AI educator and curriculum architect. Respond strictly with high-quality English educational material.",
        temperature: float = 0.2,
        model_override: Optional[str] = None
    ) -> str:
        """Call Ollama or OpenAI-compatible endpoint."""
        provider = settings.ACTIVE_PROVIDER
        model = model_override or settings.DEFAULT_LLM_MODEL

        if provider == "openai" and settings.OPENAI_API_BASE and settings.OPENAI_API_KEY:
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
            async with httpx.AsyncClient(timeout=180.0) as client:
                res = await client.post(
                    f"{settings.OPENAI_API_BASE}/chat/completions",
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
                    "num_ctx": 16384
                }
            }
            async with httpx.AsyncClient(timeout=300.0) as client:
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
        model_override: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Guarantees structured JSON generation by instructing the model and cleanly parsing markdown code blocks.
        """
        if not system_prompt:
            system_prompt = (
                "You are CourseForge AI Curriculum Architect. You strictly generate valid JSON matching the exact schema requested. "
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
            model_override=model_override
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
