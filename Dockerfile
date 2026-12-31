# ---------- Builder ----------
FROM node:26-bookworm-slim AS builder
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN mkdir -p .data
RUN npm install -g pnpm@11
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm build
RUN pnpm prune --production

# ---------- Runtime ----------
FROM node:26-bookworm-slim
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    firefox-esr openbox tini \
    xvfb \
    x11vnc \
    novnc \
    websockify \
    fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p .data

COPY --from=builder /app/node_modules node_modules/
COPY apps/extension apps/extension
COPY --from=builder /app/build build/
COPY --from=builder /app/drizzle drizzle/
COPY package.json .
COPY apps/novnc/paste.js /usr/share/novnc/app/kapan-paste.js
RUN sed -i '/src="app\/ui.js"/a\    <script type="module" src="app/kapan-paste.js"></script>' /usr/share/novnc/vnc.html
ENV DISPLAY=:99
EXPOSE 3000 6080
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "build"]
