FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1
WORKDIR /app
COPY requirements.txt fetch_models.py ./
RUN pip install --no-cache-dir -r requirements.txt && python fetch_models.py
COPY requirements-resnet.txt fetch_resnet.py ./
RUN pip install --no-cache-dir -r requirements-resnet.txt
COPY models/*.bz2 fetch_resnet.py models/
RUN python fetch_resnet.py
COPY processor.py vision.py recovery.py alternate.py cuda_faces.py ./
USER 10001:10001
RUN python -c 'import vision,alternate; vision.models(); alternate.models()'
CMD ["uvicorn","processor:app","--host","0.0.0.0","--port","8000","--no-access-log","--limit-concurrency","48"]

FROM runtime AS cuda-worker
USER root
RUN pip install --no-cache-dir 'onnxruntime-gpu[cuda,cudnn]==1.23.2'
USER 10001:10001
