FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY alya_engine ./alya_engine
ENV HOST=0.0.0.0 PORT=8001
EXPOSE 8001
CMD ["python", "-m", "alya_engine.service"]
