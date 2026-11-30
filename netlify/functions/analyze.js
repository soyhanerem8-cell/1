const PROMPT = "Sen deneyimli bir ziraat mühendisisin. Ekteki fotoğrafı incele. Fotoğraf bir bitkiyse bitkiyi tanı, hastalık, zararlı veya besin eksikliği olup olmadığını değerlendir. " +
"Yanıtı YALNIZCA geçerli JSON olarak ver (kod bloğu veya açıklama ekleme), tüm metinler Türkçe olsun. Şema: " +
'{"gecerli":boolean,"bitki":string,"bilimsel_ad":string,"saglikli":boolean,"hastalik":string veya null,"guven":"düşük"|"orta"|"yüksek","belirtiler":string (1-2 cümle),"mudahale":[string] (3-5 somut adım, kimyasal için doz verme, ziraat uzmanına yönlendir),"onleme":[string] (2-3 madde),"aciliyet":"düşük"|"orta"|"yüksek","not":string}. ' +
"Emin değilsen guven alanını düşük yap ve notta daha iyi fotoğraf için ne yapılacağını yaz. Fotoğrafta bitki yoksa gecerli false ver ve notta nedenini söyle.";

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: "" };
  let image;
  try { image = JSON.parse(event.body).image; } catch (e) { return { statusCode: 400, body: "bad request" }; }
  if (!image || image.length > 3000000) return { statusCode: 413, body: "too large" };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: "claude-sonnet-5-5",
      max_tokens: 900,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: PROMPT }
      ] }]
    })
  });
  if (res.status === 429) return { statusCode: 429, body: "rate limited" };
  if (!res.ok) return { statusCode: 502, body: "upstream error" };

  const j = await res.json();
  const t = (j.content || []).map(c => c.text || "").join("");
  const out = t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1);
  try { JSON.parse(out); } catch (e) { return { statusCode: 502, body: "parse error" }; }
  return { statusCode: 200, headers: { "content-type": "application/json" }, body: out };
};
