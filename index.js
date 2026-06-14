// Webhook de WhatsApp Cloud API para la DEMO DENTAL de atiendeMX
//
// Flujo:
// 1. Usuario escribe DEMO DENTAL
// 2. El asistente saluda
// 3. Pregunta servicio de interes
// 4. Pregunta zona
// 5. Pregunta si hay urgencia o dolor
// 6. Pregunta horario preferido
// 7. Entrega resumen del lead
// 8. Escala a humano (manda el resumen a un numero interno)

const express = require('express');
const axios = require('axios');
require('dotenv').config();

const app = express();
app.use(express.json());

const VERIFY_TOKEN = process.env.VERIFY_TOKEN;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID;
const HUMAN_NOTIFY_NUMBER = process.env.HUMAN_NOTIFY_NUMBER; // numero interno que recibe el lead
const GRAPH_VERSION = process.env.GRAPH_VERSION || 'v21.0';

// Estado de conversacion en memoria.
// IMPORTANTE: esto es solo para la demo. Si el servidor se reinicia se pierde.
// Para algo real, esto deberia guardarse en una base de datos.
const sessions = {};

// ----------------------------------------------------------------------
// Verificacion del webhook (Meta hace un GET para confirmar el endpoint)
// ----------------------------------------------------------------------
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verificado correctamente');
    return res.status(200).send(challenge);
  }

  console.warn('Fallo la verificacion del webhook');
  res.sendStatus(403);
});

// ----------------------------------------------------------------------
// Recepcion de mensajes entrantes
// ----------------------------------------------------------------------
app.post('/webhook', async (req, res) => {
  // Responder rapido a Meta, el procesamiento sigue async
  res.sendStatus(200);

  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const value = change?.value;
    const message = value?.messages?.[0];

    // Si no hay "messages", puede ser un status (entregado/leido), lo ignoramos
    if (!message) return;

    const from = message.from; // numero del usuario, formato 5215511112222
    const text = extractText(message);

    console.log(`Mensaje de ${from}: ${text}`);

    await handleMessage(from, text);
  } catch (err) {
    console.error('Error procesando webhook:', err.response?.data || err.message);
  }
});

function extractText(message) {
  if (message.type === 'text') return (message.text?.body || '').trim();
  if (message.type === 'interactive') {
    const interactive = message.interactive;
    if (interactive?.button_reply) return interactive.button_reply.title;
    if (interactive?.list_reply) return interactive.list_reply.title;
  }
  return '';
}

// ----------------------------------------------------------------------
// Logica de la conversacion (maquina de estados simple)
// ----------------------------------------------------------------------
async function handleMessage(from, text) {
  const normalized = text.toUpperCase();
  let session = sessions[from];

  // Disparador: el usuario escribe "DEMO DENTAL" (sin importar mayusculas/espacios)
  if (!session && normalized.replace(/\s+/g, ' ').includes('DEMO DENTAL')) {
    session = { step: 'SERVICE', data: {} };
    sessions[from] = session;

    await sendMessage(from,
      'Hola 👋 Soy el asistente virtual de *atiendeMX* para clinicas dentales.\n\n' +
      'Te voy a hacer unas preguntas rapidas para entender que necesitas.\n\n' +
      '¿Que servicio te interesa?\n' +
      '1. Limpieza dental\n' +
      '2. Ortodoncia\n' +
      '3. Estetica dental\n' +
      '4. Urgencia / dolor\n' +
      '5. Otro'
    );
    return;
  }

  // Usuario sin sesion activa y sin escribir el trigger
  if (!session) {
    await sendMessage(from,
      'Hola 👋 Escribe *DEMO DENTAL* para probar el asistente de citas de atiendeMX.'
    );
    return;
  }

  switch (session.step) {
    case 'SERVICE': {
      const opciones = {
        '1': 'Limpieza dental',
        '2': 'Ortodoncia',
        '3': 'Estetica dental',
        '4': 'Urgencia / dolor',
        '5': 'Otro'
      };
      session.data.servicio = opciones[text.trim()] || text;
      session.step = 'ZONE';
      await sendMessage(from, '¿En que zona o colonia te encuentras?');
      break;
    }

    case 'ZONE': {
      session.data.zona = text;
      session.step = 'URGENCY';
      await sendMessage(from,
        '¿Tienes dolor o es una urgencia?\n' +
        '1. Si, es urgente\n' +
        '2. No, puedo esperar'
      );
      break;
    }

    case 'URGENCY': {
      session.data.urgencia = text.trim() === '1' ? 'Si, urgente' : 'No, puede esperar';
      session.step = 'SCHEDULE';
      await sendMessage(from,
        '¿Que horario prefieres para tu cita?\n' +
        '1. Manana\n' +
        '2. Tarde\n' +
        '3. Cualquier horario'
      );
      break;
    }

    case 'SCHEDULE': {
      const horarios = { '1': 'Manana', '2': 'Tarde', '3': 'Cualquier horario' };
      session.data.horario = horarios[text.trim()] || text;
      session.step = 'DONE';

      const resumenUsuario =
        'Listo, esto es lo que registre:\n\n' +
        `- Servicio: ${session.data.servicio}\n` +
        `- Zona: ${session.data.zona}\n` +
        `- Urgencia: ${session.data.urgencia}\n` +
        `- Horario preferido: ${session.data.horario}\n\n` +
        'Un asesor real va a contactarte en breve para confirmar tu cita. ¡Gracias! 🙌';

      await sendMessage(from, resumenUsuario);

      // Escalar a humano (numero interno, configurado en .env)
      if (HUMAN_NOTIFY_NUMBER) {
        const resumenInterno =
          '🔔 Nuevo lead DEMO DENTAL\n\n' +
          `De: ${from}\n` +
          `Servicio: ${session.data.servicio}\n` +
          `Zona: ${session.data.zona}\n` +
          `Urgencia: ${session.data.urgencia}\n` +
          `Horario: ${session.data.horario}`;

        await sendMessage(HUMAN_NOTIFY_NUMBER, resumenInterno);
      }

      delete sessions[from];
      break;
    }

    default:
      delete sessions[from];
  }
}

// ----------------------------------------------------------------------
// Envio de mensajes via WhatsApp Cloud API
// ----------------------------------------------------------------------
async function sendMessage(to, body) {
  try {
    await axios.post(
      `https://graph.facebook.com/${GRAPH_VERSION}/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body }
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
  } catch (err) {
    console.error('Error enviando mensaje:', err.response?.data || err.message);
  }
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor escuchando en puerto ${PORT}`));
