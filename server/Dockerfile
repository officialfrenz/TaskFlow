# TaskFlow Server — Multi-stage Dockerfile
FROM node:20-alpine AS base
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy source
COPY src ./src

EXPOSE 5000

CMD ["node", "src/index.js"]
