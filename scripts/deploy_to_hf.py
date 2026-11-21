#!/usr/bin/env python3
"""
Deploy CourseForge to Hugging Face Spaces.
Reads HF_TOKEN and optional OPENAI_API_KEY from .env,
creates the Space (if not already created), configures secrets/variables,
and pushes the repository to Hugging Face Spaces.
"""
import os
import subprocess
import sys
from pathlib import Path
from huggingface_hub import HfApi

REPO_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = REPO_DIR / ".env"

def load_env(env_path: Path) -> dict:
    env_vars = {}
    if not env_path.exists():
        return env_vars
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = line.split("=", 1)
                env_vars[k.strip()] = v.strip().strip("'\"")
    return env_vars

def main():
    env = load_env(ENV_FILE)
    hf_token = env.get("HF_TOKEN") or os.environ.get("HF_TOKEN")
    openai_key = env.get("OPENAI_API_KEY") or os.environ.get("OPENAI_API_KEY")

    if not hf_token or not hf_token.strip():
        print("ERROR: HF_TOKEN is missing or empty in .env.")
        print("Please paste your Hugging Face write token into .env and run again.")
        sys.exit(1)

    hf_token = hf_token.strip()
    repo_id = "yj-builds/courseforge"
    print(f"Connecting to Hugging Face as {repo_id.split('/')[0]}...")

    api = HfApi(token=hf_token)
    
    # Verify user token
    try:
        user_info = api.whoami()
        print(f"✓ Authenticated successfully as: {user_info.get('name')}")
    except Exception as e:
        print(f"ERROR: Failed to authenticate with Hugging Face: {e}")
        sys.exit(1)

    # Create Space if it doesn't exist
    print(f"Ensuring Space '{repo_id}' exists (Docker SDK)...")
    try:
        api.create_repo(
            repo_id=repo_id,
            repo_type="space",
            space_sdk="docker",
            private=False,
            exist_ok=True,
        )
        print("✓ Space verified/created successfully.")
    except Exception as e:
        print(f"Warning/Error creating space: {e}")

    # Set Space Variables
    print("Configuring Space environment variables...")
    variables = {
        "DEMO_MODE": "true",
        "ALLOWED_HOSTS": "*",
        "ACTIVE_PROVIDER": "openai",
        "OPENAI_MODEL": "gpt-4o-mini",
    }
    for key, value in variables.items():
        try:
            api.set_space_variable(repo_id=repo_id, key=key, value=value)
            print(f"  ✓ Set variable {key}={value}")
        except Exception as e:
            print(f"  Note on variable {key}: {e}")

    # Set Space Secrets (e.g. OPENAI_API_KEY)
    if openai_key and openai_key.strip():
        print("Configuring OpenAI API Key secret...")
        try:
            api.set_space_secret(repo_id=repo_id, key="OPENAI_API_KEY", value=openai_key.strip())
            print("  ✓ Set secret OPENAI_API_KEY")
        except Exception as e:
            print(f"  Note on secret OPENAI_API_KEY: {e}")

    # Push to Hugging Face Space git remote
    print("\nPushing code and demo database to Hugging Face Space...")
    push_url = f"https://yj-builds:{hf_token}@huggingface.co/spaces/{repo_id}"
    cmd = ["git", "push", push_url, "main:main", "--force"]
    
    result = subprocess.run(cmd, cwd=str(REPO_DIR), capture_output=True, text=True)
    if result.returncode != 0:
        # Sanitize token from error output if present
        err = result.stderr.replace(hf_token, "[REDACTED]")
        print(f"ERROR pushing to Hugging Face:\n{err}")
        sys.exit(1)
    
    print("✓ Successfully pushed code to Hugging Face Space!")
    print("\n" + "=" * 60)
    print("🚀 DEPLOYMENT IN PROGRESS!")
    print(f"Live Space:   https://huggingface.co/spaces/{repo_id}")
    print(f"Live Web App: https://yj-builds-courseforge.hf.space")
    print("=" * 60)

if __name__ == "__main__":
    main()
