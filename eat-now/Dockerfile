# =========================
# Stage 1: Build Angular app
# =========================
FROM node:18-alpine AS build-step
 
WORKDIR /app
 
# Copy package files
COPY package*.json ./
 
# Install dependencies
RUN npm install
 
# Copy rest of the app
COPY . .
 
# Build Angular app
RUN npx ng build --configuration production
 
# =========================
# Stage 2: Serve with Nginx
# =========================
FROM nginx:alpine

COPY --from=build-step /app/dist/eat-now/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]