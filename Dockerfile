FROM nginxinc/nginx-unprivileged:1.27-alpine
ARG GIT_COMMIT=dev
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY site /usr/share/nginx/html
RUN echo "$GIT_COMMIT" > /usr/share/nginx/html/versao.txt
EXPOSE 8080
