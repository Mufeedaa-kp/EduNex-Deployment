FROM node:24-slim
WORKDIR /app
RUN npm install -g pnpm@12.9.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter api... && rm -rf /root/.cache/pnpm /root/.local/share/pnpm
COPY apps/api apps/api
RUN pnpm --filter api build
ENV NODE_ENV=production
EXPOSE 5000
CMD ["node", "apps/api/dist/server.js"]
