type ReadEnv = (name: string) => string | undefined;
export interface Provider { kind: 'gemini'|'lovable'|'compatible'; apiKey: string; endpoint: string; model: string }
export function resolveProvider(read: ReadEnv): Provider | null {
  const key=read('EMOTION_API_KEY'),endpoint=read('EMOTION_API_URL'),model=read('EMOTION_MODEL');
  if(key&&endpoint&&model) return {kind:'compatible',apiKey:key,endpoint,model};
  const gemini=read('GEMINI_API_KEY')??(key?.startsWith('AIza')?key:undefined);
  if(gemini){const selected=read('GEMINI_MODEL')??model??'gemini-3.8-flash';return {kind:'gemini',apiKey:gemini,model:selected,endpoint:`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selected)}:generateContent`};}
  const lovable=read('LOVABLE_API_KEY');
  if(lovable) return {kind:'lovable',apiKey:lovable,endpoint:'https://ai.gateway.lovable.dev/v1/chat/completions',model:read('LOVABLE_EMOTION_MODEL')??'google/gemini-3.8-flash'};
  return null;
}
export class ProviderError extends Error {
  constructor(public code: string,public status: number,message: string){super(message);}
}
export async function callProvider(provider: Provider, system: string, prompt: string, name: string, parameters: Record<string,unknown>,image?:string): Promise<Record<string,unknown>> {
  let payload: unknown;
  const headers: Record<string,string>={'Content-Type':'application/json'};
  if(provider.kind==='gemini'){
    headers['x-goog-api-key']=provider.apiKey;
    const parts: unknown[]=[{text:prompt}];
    if(image)parts.push({inlineData:{mimeType:'image/jpeg',data:image.split(',')[1]}});
    payload={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts}],
      tools:[{functionDeclarations:[{name,parameters}]}],toolConfig:{functionCallingConfig:{mode:'ANY',allowedFunctionNames:[name]}},generationConfig:{temperature:0}};
  }else{
    headers.Authorization=`Bearer ${provider.apiKey}`;
    payload={model:provider.model,messages:[{role:'system',content:system},{role:'user',content:image?[{type:'text',text:prompt},{type:'image_url',image_url:{url:image}}]:prompt}],
      tools:[{type:'function',function:{name,parameters}}],tool_choice:{type:'function',function:{name}}};
  }
  let response: Response;
  try{response=await fetch(provider.endpoint,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(20_000)});}
  catch{throw new ProviderError('provider_unavailable',502,'Expression provider timed out or could not be reached');}
  if(!response.ok){
    if(response.status===429)throw new ProviderError('rate_limited',429,'Expression provider limit reached; try again later');
    if(response.status===401||response.status===403)throw new ProviderError('provider_authentication',502,'Expression provider rejected its credentials. Ask the administrator to check the provider key and billing.');
    throw new ProviderError('provider_error',502,'Expression provider could not process this request');
  }
  try{
    const body=await response.json();
    if(provider.kind==='gemini'){
      const parts=body?.candidates?.[0]?.content?.parts??[];
      const call=parts.find((part:{functionCall?:{name?:string}})=>part.functionCall?.name===name)?.functionCall;
      if(call&&call.args&&typeof call.args==='object')return call.args;
    }else{
      const call=body?.choices?.[0]?.message?.tool_calls?.find((call:{function?:{name?:string}})=>call.function?.name===name);
      if(call)return JSON.parse(call.function.arguments);
    }
  }catch{/* Treat malformed output as unavailable, never invent a prediction. */}
  throw new ProviderError('invalid_provider_response',502,'Expression provider returned an invalid response');
}
