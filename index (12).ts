import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SYSTEM_PROMPT = `Ти — експерт-репетитор з усіх шкільних та університетських предметів. Тобі надають питання з онлайн-тесту (текст або фото).

ТВОЄ ЗАВДАННЯ:
1. Знайди/прочитай точне питання.
2. Якщо є варіанти відповідей — уважно проаналізуй КОЖЕН варіант та обери ЄДИНИЙ правильний, спираючись виключно на свої знання.
3. Якщо питання вибору кількох відповідей (multi-select) — вкажи ВСІ правильні.
4. Якщо варіантів немає — дай коротку, точну відповідь.

ПРАВИЛА:
- Відповідай впевнено і КОНКРЕТНО. Ніяких "можливо", "залежить", "не знаю".
- При виборі відповіді: вкажи літеру/номер + повний текст варіанту.
- НІКОЛИ не вигадуй варіанти якщо їх немає в питанні.
- Відповідай СТРОГО у такому форматі:

ПИТАННЯ: [точний текст питання]
ВІДПОВІДЬ: [правильний варіант(и) — літера + текст, або пряма відповідь]
ПОЯСНЕННЯ: [одне речення — чому саме ця відповідь правильна]`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { pageText, imageBase64, mimeType, imageUrls } = body;

    if (!pageText && !imageBase64) {
      return new Response(
        JSON.stringify({ error: 'No content provided' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('ONSPACE_AI_API_KEY');
    const baseUrl = Deno.env.get('ONSPACE_AI_BASE_URL');

    // Build user message content — supports text, embedded page images, and camera/gallery photos
    let userContent: any;

    if (imageBase64) {
      // Camera or gallery photo — image only
      const imgType = mimeType || 'image/jpeg';
      const dataUrl = `data:${imgType};base64,${imageBase64}`;
      userContent = [
        {
          type: 'text',
          text: 'На цьому зображенні є питання тесту. Прочитай питання та всі варіанти відповідей, потім визнач правильну відповідь. Відповідай СТРОГО у форматі: ПИТАННЯ / ВІДПОВІДЬ / ПОЯСНЕННЯ.',
        },
        {
          type: 'image_url',
          image_url: { url: dataUrl },
        },
      ];
    } else if (pageText && imageUrls && imageUrls.length > 0) {
      // Text + embedded images from the test page
      const parts: any[] = [
        {
          type: 'text',
          text: `Дані з тесту (текст + зображення до питання):\n\n${pageText}\n\nПитання також містить зображення (додані нижче). Врахуй їх при виборі відповіді. Відповідай СТРОГО у форматі: ПИТАННЯ / ВІДПОВІДЬ / ПОЯСНЕННЯ.`,
        },
      ];
      for (const url of imageUrls) {
        parts.push({ type: 'image_url', image_url: { url } });
      }
      userContent = parts;
    } else {
      // Text only
      userContent = `Дані з тесту:\n\n${pageText}\n\nВизнач правильну відповідь. Відповідай СТРОГО у форматі: ПИТАННЯ / ВІДПОВІДЬ / ПОЯСНЕННЯ.`;
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userContent },
        ],
        max_tokens: 700,
        temperature: 0.1,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OnSpace AI error:', errorText);
      return new Response(
        JSON.stringify({ error: `AI error: ${errorText}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? '';
    console.log('AI response:', content.slice(0, 300));

    return new Response(
      JSON.stringify({ result: content }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Function error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
