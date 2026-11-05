# Hugging Face Space (sdk: docker). Playwright's image ships Chromium + all system deps.
FROM mcr.microsoft.com/playwright/python:v1.64.0-noble

# HF Spaces run as uid 1000
RUN useradd -m -u 1000 user || true
WORKDIR /home/user/app
COPY --chown=1000:1000 requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=1000:1000 . .
USER 1000
ENV PORT=7860 PYTHONUNBUFFERED=1 PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
EXPOSE 7860
CMD ["python", "app.py"]
