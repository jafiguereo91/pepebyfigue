# Pepe by Figue

App para escanear el QR de los boletos de **Primitiva (con Joker)** y **Bonoloto** y saber si tienen premio.
Letra grande y resultado en voz alta. Una sola función: escanear el boleto. Si ha tocado, dice qué números ha acertado y dónde cobrarlo.
**Funciona solo con internet y no guarda nada en el móvil**: ni boletos ni resultados.

## Cómo publicarla (como Tempo)

1. Crea un repositorio nuevo en GitHub, por ejemplo `miboleto`, y sube **todo el contenido de esta carpeta**, incluida la carpeta oculta `.github`.
2. **Settings → Pages**: en *Source* elige `Deploy from a branch`, rama `main`, carpeta `/ (root)`. Guarda.
3. **Settings → Actions → General → Workflow permissions**: marca **Read and write permissions** y guarda. Así el robot puede guardar los resultados.
4. **Actions → Actualizar resultados → Run workflow** para lanzarlo la primera vez. Después se ejecuta solo todas las noches.
   - Si sale en rojo, ábrelo y mira el registro. Si Loterías bloquea a GitHub, la app sigue intentando bajar los resultados directamente desde el móvil.
5. La app queda en `https://jafiguereo91.github.io/miboleto/`.

## Instalarla en el móvil de tu padre (Android)

1. Abre el enlace en **Chrome** (el móvil necesita internet).
2. Menú ⋮ → **Añadir a pantalla de inicio** (o **Instalar aplicación**).
3. Ábrela una vez, pulsa **ESCANEAR BOLETO** y luego **PERMITIR LA CÁMARA**. Cuando el móvil pregunte, elige **«Mientras se usa la aplicación»**. Si alguna vez se deniega sin querer, la propia app explica paso a paso cómo activarla en los ajustes.
4. Comprueba que el móvil tenga instalada la **voz en español** (Ajustes → Accesibilidad → Texto a voz).

## Cómo funciona

- El QR del resguardo lleva todo el boleto: juego, apuestas, reintegro, Joker y sorteos que cubre. La app lo lee **sin internet**.
- Cada vez que se escanea, los resultados se consultan por internet directamente en el servicio oficial de Loterías y Apuestas del Estado. Si el navegador del móvil no lo permite, usa `resultados.json`, que es una copia exacta de ese servicio que el robot descarga cada noche (está en GitHub, no en el móvil).
- No se guarda nada en el móvil. Sin internet, la app avisa de que hay que conectarse.
- Si un sorteo aún no se ha celebrado, lo dice y pide volver a escanear después.

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | La app (pantallas, escáner, voz) |
| `logica.js` | Lectura del QR y cálculo de premios |
| `jsQR.js` | Lector de QR de reserva para móviles sin lector propio |
| `resultados.json` | Resultados de los últimos 100 días, en GitHub (lo actualiza el robot) |
| `scripts/` y `.github/` | El robot que baja los resultados cada noche |

## Formato del QR

Descifrado de los boletos reales:
`A=código;P=juego(1 Primitiva, 2 Bonoloto);S=sorteo+fecha:nº de sorteos;W=1;.1=apuesta1.2=apuesta2;T=terminal;R=reintegro;J=joker o NO;`

> Los resultados se consultan en el servicio oficial de Loterías y Apuestas del Estado. El premio se cobra presentando el resguardo en una administración. App personal: no es una app de Loterías y Apuestas del Estado.
