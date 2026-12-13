const { join } = require('path');

// Chrome se descarga dentro del proyecto y no en ~/.cache/puppeteer: en Render solo llega a runtime lo que el build deja
// en el directorio del servicio. Tiene efecto al instalar puppeteer (npm ci / npm install), que es cuando baja el navegador.
/**
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
    cacheDirectory: join(__dirname, '.cache', 'puppeteer')
};
