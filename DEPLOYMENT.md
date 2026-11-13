# CourseForge — Free Production Deployment Guide 🚀

CourseForge can be deployed **100% free** without requiring paid cloud subscriptions or credit card commitments.

Because CourseForge includes a unified `Dockerfile` that packages both the React frontend and FastAPI backend into a single image, you only need to deploy **one service** on one free domain.

---

## Option 1 (Recommended): Render Free Web Service

Render provides a **100% free web service tier** with free automatic SSL certificates, continuous deployment from GitHub, and custom domain support.

### Step 1: Push your latest changes to GitHub
Ensure your repository `YashJha22/courseforge` is up to date on `main`.

### Step 2: Create a free Web Service on Render
1. Go to [dashboard.render.com](https://dashboard.render.com/) and sign in with GitHub.
2. Click **New +** $\to$ **Web Service**.
3. Select your repository: `YashJha22/courseforge`.
4. Configure the service:
   - **Name:** `courseforge` (or any name you choose)
   - **Language / Runtime:** `Docker`
   - **Region:** Choose the region closest to you (e.g. `Oregon (US West)` or `Frankfurt (EU)`)
   - **Branch:** `main`
   - **Instance Type:** `Free` ($0/month)
5. Under **Environment Variables**, add:
   - `ALLOWED_HOSTS`: `*`
   - `ACTIVE_PROVIDER`: `openai` (or `ollama` if using an external tunnel)
   - `OPENAI_API_KEY`: `your_openai_or_openrouter_api_key`
   - `OPENAI_API_BASE`: `https://api.openai.com/v1` (or your OpenRouter / Groq / Ollama base URL)
   - `OPENAI_MODEL`: `gpt-4o-mini` (or `meta-llama/llama-3.1-8b-instruct`)
6. Click **Deploy Web Service**.

> **Note on Free Tier Sleep:** On Render's free tier, inactive services sleep after 15 minutes of inactivity and wake up automatically on the next HTTP request (~30–50s spin up).

---

## Option 2: Hugging Face Spaces (100% Free, Never Sleeps, 16GB RAM)

Hugging Face Spaces offers free Docker hosting with **2 vCPUs, 16 GB RAM**, and it **does not spin down** when idle!

### Step 1: Create a Space
1. Go to [huggingface.co/spaces](https://huggingface.co/spaces) and click **Create new Space**.
2. Space Name: `courseforge`.
3. Space SDK: Select **Docker** $\to$ **Blank**.
4. Space Hardware: **Free (CPU basic · 2 vCPU · 16 GB)**.
5. Visibility: **Public** (or **Private**).

### Step 2: Push code to Hugging Face
Add your Space as a remote and push:
```bash
git remote add space https://huggingface.co/spaces/YOUR_USERNAME/courseforge
git push space main
```
Or in Space Settings, enable **GitHub Sync** from `YashJha22/courseforge`.

### Step 3: Add Secrets in Space Settings
In **Settings** $\to$ **Variables and secrets**, add:
- `PORT`: `7860`
- `ALLOWED_HOSTS`: `*`
- `OPENAI_API_KEY`: `your_api_key`
- `OPENAI_API_BASE`: `https://api.openai.com/v1`
- `OPENAI_MODEL`: `gpt-4o-mini`
- `ACTIVE_PROVIDER`: `openai`

Your app is immediately live at `https://YOUR_USERNAME-courseforge.hf.space`!

---

## Option 3: Koyeb (100% Free Nano Instance)

Koyeb offers a free nano instance that is always active:

1. Sign up at [koyeb.com](https://www.koyeb.com/).
2. Click **Create Service** $\to$ **GitHub**.
3. Select `YashJha22/courseforge`.
4. Choose **Dockerfile** builder.
5. Instance size: **Free (Nano)**.
6. Set Environment Variables:
   - `ALLOWED_HOSTS`: `*`
   - `OPENAI_API_KEY`: `your_api_key`
   - `ACTIVE_PROVIDER`: `openai`
7. Click **Deploy**.

---

## Option 4: Decoupled (Vercel Frontend + Render Backend)

If you prefer hosting the React frontend on **Vercel** for instant global edge delivery:

1. **Deploy Backend to Render** (following Option 1). Note the backend URL, e.g., `https://courseforge-api.onrender.com`.
2. **Deploy Frontend to Vercel**:
   - Go to [vercel.com](https://vercel.com/) and import `YashJha22/courseforge`.
   - Root Directory: `frontend`.
   - Framework Preset: `Vite`.
   - Add Environment Variable:
     - `VITE_API_BASE_URL`: `https://courseforge-api.onrender.com`
   - Click **Deploy**.
3. In Render backend settings, add Vercel's domain to `ALLOWED_ORIGINS`:
   - `ALLOWED_ORIGINS`: `https://your-courseforge-app.vercel.app`

---

## Testing Your Production Build Locally (Before Pushing)

You can verify the production Docker container on your local machine anytime:

```bash
# Build the Docker image
docker build -t courseforge:latest .

# Run the container locally on port 8000
docker run -p 8000:8000 -e ALLOWED_HOSTS="*" -e PORT=8000 courseforge:latest
```

Then visit [http://localhost:8000](http://localhost:8000) to test the live production build.
