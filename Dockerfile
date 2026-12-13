# Dùng cho host nào thích Docker (Koyeb, Fly.io, VPS…).
FROM node:20-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY . .
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "server/server.mjs"]
