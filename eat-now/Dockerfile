# =========================
# Stage 1: Build Angular app
# =========================
FROM node:18-alpine AS build-step
 
# Set working directory
WORKDIR /app
 
# Copy package files first (better caching)
COPY package*.json ./
 
# Install dependencies
RUN npm install
 
# Copy rest of the Angular workspace
COPY . .

# Build the Angular app in production mode
RUN npm run build -- --configuration production

# =========================
# Stage 2: Serve with Nginx
# =========================
FROM nginx:alpine

# Copy the build output from the build-step stage to the nginx html directory
# In Angular 17+, the build output is typically in dist/<app-name>/browser
COPY --from=build-step /app/dist/eat-now/browser /usr/share/nginx/html

# Expose port 80 for Render (Render will automatically detect this)
EXPOSE 80

# Start Nginx and keep it running in the foreground
CMD ["nginx", "-g", "daemon off;"]
