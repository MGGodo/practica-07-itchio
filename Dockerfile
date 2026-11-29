# Backend del Observatorio (FlightPHP + proxy cURL) para Koyeb, Render o cualquier host con Docker.
# Solo se copia la carpeta api/: el frontend se publica aparte en itch.io.
FROM php:8.2-apache

# pdo_mysql para MySQL/MariaDB; cURL y OpenSSL ya vienen en la imagen oficial
RUN docker-php-ext-install pdo_mysql \
    && a2enmod rewrite headers \
    && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf \
    && echo 'ServerName localhost' > /etc/apache2/conf-enabled/servername.conf

# Koyeb/Render indican el puerto con $PORT; Apache expande ${PORT} al arrancar
ENV PORT=8000
RUN sed -i 's/^Listen 80$/Listen ${PORT}/' /etc/apache2/ports.conf \
    && sed -i 's/<VirtualHost \*:80>/<VirtualHost *:${PORT}>/' /etc/apache2/sites-available/000-default.conf

COPY api/ /var/www/html/
RUN rm -f /var/www/html/config.php && chown -R www-data:www-data /var/www/html

EXPOSE 8000
HEALTHCHECK --interval=60s --timeout=5s CMD curl -fs http://localhost:${PORT}/health || exit 1
