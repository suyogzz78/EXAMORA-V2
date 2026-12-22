FROM python:3.11-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip wheel --no-cache-dir -r requirements.txt -w /wheels

FROM python:3.11-slim
ARG MODEL_NAME=buffalo_l
ARG POSE_SOURCE=landmarks
ENV PYTHONUNBUFFERED=1 MODEL_ROOT=/models MODEL_NAME=${MODEL_NAME} POSE_SOURCE=${POSE_SOURCE} MPLCONFIGDIR=/tmp
COPY --from=build /wheels /wheels
RUN pip install --no-cache-dir /wheels/* && rm -rf /wheels
# Bake the model into the image so containers start offline and fast.
# FaceAnalysis loads every .onnx in the pack before filtering, so drop the unused ones
# (gender/age, 2D landmarks; and 3D landmarks when pose comes from keypoints) to cut peak RAM.
RUN python -c "from insightface.app import FaceAnalysis; FaceAnalysis(name='${MODEL_NAME}', root='/models').prepare(ctx_id=-1)" \
    && cd /models/models/${MODEL_NAME} && rm -f genderage.onnx 2d106det.onnx \
    && if [ "${POSE_SOURCE}" = "kps" ]; then rm -f 1k3d68.onnx; fi \
    && ls -la && useradd -r app
WORKDIR /srv
COPY app ./app
COPY tests ./tests
USER app
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD python -c "import os, urllib.request; urllib.request.urlopen('http://localhost:%s/health' % os.getenv('PORT', '8000'))"
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers ${WORKERS:-2}"]
