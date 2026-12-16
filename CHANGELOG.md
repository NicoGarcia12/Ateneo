# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).
## [1.0.0] - 2026-12-16

### Added

- Exigir JWT en la API, roles y acceso solo a los datos propios (#44)

- Mandar los mails con la API de Brevo (#46)

- Verificar el mail al registrarse (#53)


### Fixed

- Limitar los intentos de contraseña y de código de reseteo, y bajar el tope del body (#42)

- Sacar el código de reseteo de la API y los datos reales del seed (#43)

- Topes de intentos por código de reseteo, por cuenta y por IP (#52)


