FROM node:24-slim
WORKDIR /app

COPY package*.json ./
COPY scripts ./scripts
COPY vendor ./vendor
RUN npm ci

COPY . .
ARG NEXT_PUBLIC_VAPI_WEB_TOKEN
ARG NEXT_PUBLIC_VAPI_SERVER_URL
RUN npm run build

EXPOSE 3000
# Render injects $PORT at runtime; fall back to 3000 locally.
CMD ["sh", "-c", "npx next start -p ${PORT:-3000}"]