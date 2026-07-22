FROM node:22-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies using Taobao registry
RUN npm ci --registry=https://registry.npmmirror.com/

# Copy project files
COPY . .

# Build frontend
RUN npm run build

# Expose the port the app runs on
EXPOSE 3001

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3001

# Start the application using tsx
CMD ["npx", "tsx", "api/server.ts"]
