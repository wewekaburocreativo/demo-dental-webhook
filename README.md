# DEMO DENTAL - Webhook de WhatsApp (atiendeMX)

Webhook minimo en Node.js que implementa el flujo DEMO DENTAL:

1. Usuario escribe `DEMO DENTAL`
2. El asistente saluda
3. Pregunta servicio de interes
4. Pregunta zona
5. Pregunta si hay urgencia o dolor
6. Pregunta horario preferido
7. Entrega resumen del lead
8. Escala a humano (manda el resumen a tu numero interno)

Sin IA todavia - es un arbol de decision simple. Es honesto: no promete nada que no haga.

## 1. Probar localmente (opcional)

```bash
cd demo-dental-webhook
npm install
cp .env.example .env
# Edita .env y pon WHATSAPP_TOKEN, PHONE_NUMBER_ID, HUMAN_NOTIFY_NUMBER
npm start
```

Para probar localmente con Meta necesitas exponer tu puerto a internet,
por ejemplo con `ngrok http 3000`. Para algo mas estable, mejor desplegar
directo (paso 2).

## 2. Desplegar gratis (Render)

1. Crea una cuenta en https://render.com (gratis).
2. Sube esta carpeta a un repositorio de GitHub (o conecta Render directo
   a tu cuenta de GitHub y selecciona el repo).
3. En Render: "New +" -> "Web Service" -> selecciona el repo.
4. Configuracion:
   - Build command: `npm install`
   - Start command: `npm start`
5. En "Environment" agrega las variables de `.env.example`:
   - `VERIFY_TOKEN` (inventa un texto, ej. `atiendemx_demo_2026`)
   - `WHATSAPP_TOKEN` (de Meta, ver paso 3)
   - `PHONE_NUMBER_ID` (de Meta, ver paso 3)
   - `HUMAN_NOTIFY_NUMBER` (tu numero interno, con codigo de pais, sin `+`)
6. Deploy. Render te da una URL tipo `https://demo-dental-webhook.onrender.com`.

## 3. Obtener token y Phone Number ID (Meta)

En developers.facebook.com -> tu app (atiendeMX Demo) -> WhatsApp ->
Configuracion de la API:

- "Identificador de numero de telefono" -> `PHONE_NUMBER_ID`
- "Generar token de acceso" -> `WHATSAPP_TOKEN`

Nota: el token temporal dura ~24h. Para que la demo no se caiga sola,
mas adelante hay que generar un token permanente desde un "System User"
en el Administrador comercial (Business Manager). Por ahora, para probar,
el temporal sirve.

## 4. Configurar el webhook en Meta

En la misma seccion de WhatsApp -> "Configuracion" -> "Webhooks":

- URL de devolucion de llamada: `https://TU-URL-DE-RENDER.onrender.com/webhook`
- Token de verificacion: el mismo valor que pusiste en `VERIFY_TOKEN`
- Suscribete al campo `messages`

## 5. Probar

Desde tu WhatsApp, escribe al numero de prueba: `DEMO DENTAL`

Deberias recibir el saludo y avanzar por las 4 preguntas. Al final,
tu numero (`HUMAN_NOTIFY_NUMBER`) recibe el resumen del lead.

## Siguientes pasos (no incluidos aun)

- Guardar los leads en una base de datos / hoja de calculo (ahora solo
  se manda por WhatsApp al numero interno).
- Conectar el boton de WhatsApp del sitio para que el mensaje precargado
  sea `DEMO DENTAL`.
- Token permanente (System User) para que no se caiga cada 24h.
- Agregar IA solo cuando el flujo basico ya este validado con usuarios reales.
