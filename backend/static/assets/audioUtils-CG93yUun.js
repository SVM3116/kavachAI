import{i as e}from"./trash-2-DwYZWFAT.js";import{t}from"./config-BRPky4b5.js";var n=e(`printer`,[[`path`,{d:`M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2`,key:`143wyd`}],[`path`,{d:`M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6`,key:`1itne7`}],[`rect`,{x:`6`,y:`14`,width:`12`,height:`8`,rx:`1`,key:`1ue0tg`}]]),r=(e,t)=>{let n=t;if(!n&&typeof window<`u`&&window.location){let e=(window.location.pathname||``).toLowerCase();e.includes(`/inquest`)?n=`inquest`:e.includes(`/panchanama`)?n=`panchanama`:e.includes(`/witness`)?n=`witness`:e.includes(`/complaint`)&&(n=`complaint`)}n||=`complaint`;let r=`${n}_statement.mp3`;if(!e||typeof e!=`string`)return r;let i=e.toLowerCase();if(i.includes(`inquest`)||i.includes(`panchanama`)||i.includes(`witness`)||i.includes(`complaint`)||i.includes(`audio_enhanced`)||i.includes(`original`)||i.includes(`cleaned`)||i.includes(`transcribe`)||i.includes(`statement`)||i.includes(`recording`)||i.includes(`audio`))return r;let a=e.replace(/^(?:COMPLAINT|PANCHANAMA|INQUEST|WITNESS|AUDIO)_(?:ENHANCED|ORIGINAL|DIRECT)_|^cleaned_|^transcribe_[0-9a-fA-F]+_|^panch_direct_[0-9a-fA-F]+_|^inq_[0-9a-fA-F]+_|^wit_[0-9a-fA-F]+_/i,``).replace(/\.[^/.]+$/,``).trim();return/^[0-9a-fA-F_-]{16,}$/.test(a)||!a?r:`${a}.mp3`},i=(e,n=null)=>{if(!e||typeof e!=`string`)return``;if(e.startsWith(`blob:`)||e.startsWith(`data:`))return e;let r=e.trim();if(r.startsWith(`gs://`)||r.startsWith(`gs:/`)||r.startsWith(`/gs:/`)||r.startsWith(`/gs://`)||r.includes(`storage.googleapis.com`)||r.includes(`/media/documents/`)||r.includes(`/media/images/`)||r.includes(`/media/videos/`)||r.includes(`/media/audio/`)||r.includes(`/media/complaint/`)||r.includes(`/media/panchanama/`)||r.includes(`/media/inquest/`)||r.includes(`/media/witness/`)){let e=r.split(`/`).pop().split(`?`)[0];e&&(r=`/api/cases/evidence/${e}`)}let i=r;!r.startsWith(`http://`)&&!r.startsWith(`https://`)&&(i=`${t}${r.startsWith(`/`)?r:`/${r}`}`);let a=n||(typeof localStorage<`u`?localStorage.getItem(`kavach_token`)||localStorage.getItem(`token`)||localStorage.getItem(`ksp_token`)||sessionStorage.getItem(`kavach_token`):null);return a&&!i.includes(`token=`)&&(i+=`${i.includes(`?`)?`&`:`?`}token=${encodeURIComponent(a)}`),i},a=async(e,n=`kavach_document`)=>{if(!e)return;let r=window.location.origin,i=localStorage.getItem(`kavach_language`)||`en`,a=i===`kn`,o=a?`ಕವಚ AI`:`KavachAI`,s=a?`ಎಐ-ಆಧಾರಿತ ಪೊಲೀಸ್ ದಾಖಲೀಕರಣ ವ್ಯವಸ್ಥೆ`:`AI-Based Police Documentation System`,c=a?`ಅಧಿಕೃತ PDF ದಾಖಲೆ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ`:`Generating Official Legal Document PDF`,l=a?`ದಯವಿಟ್ಟು ನಿರೀಕ್ಷಿಸಿ, ಶಾಸನಬದ್ಧ ಮುದ್ರಣ ಪ್ರತಿ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...`:`Formatting official Karnataka Police PDF document...`,u=a?`${n} | ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ಕವಚ AI`:`${n} | Karnataka State Police • Kavach AI`,d=null;try{d=window.open(`about:blank`,`_blank`),d&&(d.document.title=u,d.document.body.innerHTML=`
        <!DOCTYPE html>
        <html lang="${i}">
        <head>
          <meta charset="UTF-8">
          <base href="${r}/">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${u}</title>
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              margin: 0;
              padding: 1rem;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              background-color: rgba(11, 25, 44, 0.85);
              backdrop-filter: blur(8px);
              -webkit-backdrop-filter: blur(8px);
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            }
            .ksp-card {
              background: #ffffff;
              border-radius: 16px;
              width: 100%;
              max-width: 440px;
              box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
              padding: 1.75rem 1.5rem;
              text-align: center;
              animation: kspFadeIn 0.3s ease-out;
            }
            @keyframes kspFadeIn {
              from { opacity: 0; transform: scale(0.96); }
              to { opacity: 1; transform: scale(1); }
            }
            .ksp-logo-wrap {
              margin-bottom: 1.25rem;
              display: flex;
              justify-content: center;
            }
            .ksp-logo {
              width: 52px;
              height: 52px;
              object-fit: contain;
              filter: drop-shadow(0 3px 6px rgba(0,0,0,0.15));
            }
            .ksp-title {
              font-size: 18px;
              font-weight: 800;
              color: #0b192c;
              letter-spacing: -0.02em;
              margin-bottom: 2px;
            }
            .ksp-title-kn {
              font-size: 15px;
              font-weight: 700;
              color: #d4860b;
            }
            .ksp-subtitle {
              font-size: 12px;
              font-weight: 600;
              color: #64748b;
              margin-bottom: 1.75rem;
            }
            .ksp-stage {
              font-size: 15px;
              font-weight: 700;
              color: #0b192c;
              margin-bottom: 1.25rem;
              line-height: 1.4;
            }
            .ksp-progress-wrap {
              margin-bottom: 1rem;
              width: 100%;
            }
            .ksp-progress-track {
              width: 100%;
              height: 8px;
              background: #f1f5f9;
              border-radius: 4px;
              overflow: hidden;
              margin-bottom: 8px;
            }
            .ksp-progress-fill {
              height: 100%;
              width: 18%;
              background: linear-gradient(90deg, #d4860b 0%, #0b192c 100%);
              border-radius: 4px;
              transition: width 0.05s ease-out;
            }
            .ksp-progress-val {
              font-size: 13px;
              font-weight: 800;
              color: #d4860b;
              font-family: monospace;
            }
            .ksp-submsg {
              font-size: 12.5px;
              color: #64748b;
              font-weight: 500;
              line-height: 1.4;
            }
          </style>
        </head>
        <body>
          <div class="ksp-card">
            <div class="ksp-logo-wrap">
              <img src="/ksp_logo.svg" alt="Karnataka State Police Logo" class="ksp-logo" />
            </div>
            <div class="ksp-title">
              ${o}
            </div>
            <div class="ksp-subtitle">
              ${s}
            </div>
            <div class="ksp-stage">
              ${c}
            </div>
            <div class="ksp-progress-wrap">
              <div class="ksp-progress-track">
                <div id="kspProgressFill" class="ksp-progress-fill" style="width: 18%; transition: width 0.05s ease-out;"></div>
              </div>
              <div id="kspProgressVal" class="ksp-progress-val">18%</div>
            </div>
            <div class="ksp-submsg">
              ${l}
            </div>
          </div>
        </body>
        </html>
      `)}catch(e){console.warn(`Could not pre-open blank tab:`,e)}let f=18,p=setInterval(()=>{if(!d||d.closed){clearInterval(p);return}try{let e=d.document;if(!e)return;let t=e.getElementById(`kspProgressFill`),n=e.getElementById(`kspProgressVal`);if(t&&n&&f<98){let e=f<65?Math.floor(Math.random()*5)+5:Math.floor(Math.random()*3)+2;f=Math.min(98,f+e),t.style.width=`${f}%`,n.innerText=`${f}%`}}catch{}},40),m=localStorage.getItem(`kavach_token`),h=e;if(h.includes(`token=`)&&(h=h.replace(/([?&])token=[^&]+(&|$)/,(e,t,n)=>t===`?`&&n?`?`:``),(h.endsWith(`?`)||h.endsWith(`&`))&&(h=h.slice(0,-1))),h.startsWith(`gs://`)||h.startsWith(`gs:/`)||h.startsWith(`/gs:/`)||h.startsWith(`/gs://`)||h.includes(`storage.googleapis.com`)||h.includes(`/media/`)){let e=h.split(`/`).pop().split(`?`)[0];e&&(h=`/api/cases/evidence/${e}`)}!h.startsWith(`http://`)&&!h.startsWith(`https://`)&&(h=`${t}${h.startsWith(`/`)?h:`/${h}`}`);try{let e=await fetch(h,{method:`GET`,headers:m?{Authorization:`Bearer ${m}`}:{},credentials:`include`});if(!e.ok){clearInterval(p);let t=`PDF generation failed (${e.status}: ${e.statusText})`;throw d&&!d.closed&&(d.document.body.innerHTML=`
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background-color: rgba(11, 25, 44, 0.85); margin: 0; padding: 1rem;">
            <div style="background: #ffffff; border-radius: 16px; width: 100%; max-width: 440px; box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35); padding: 1.75rem 1.5rem; text-align: center; border-top: 4px solid #ef4444;">
              <img src="/ksp_logo.svg" alt="Karnataka State Police Logo" style="width: 52px; height: 52px; object-fit: contain; margin-bottom: 1rem;" />
              <div style="font-size: 18px; font-weight: 800; color: #0b192c; margin-bottom: 2px;">${o}</div>
              <div style="font-size: 15px; font-weight: 700; color: #ef4444; margin: 1.25rem 0 0.5rem 0;">${a?`PDF ರಚನೆ ವಿಫಲವಾಗಿದೆ (${e.status})`:`PDF Generation Failed (${e.status})`}</div>
              <div style="font-size: 13px; color: #64748b; line-height: 1.4;">${a?`ಅಧಿಕೃತ PDF ದಾಖಲೆಯನ್ನು ಪ್ರದರ್ಶಿಸಲು ಸಾಧ್ಯವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುನಃ ಪ್ರಯತ್ನಿಸಿ.`:`Unable to render the official PDF document. Please verify backend status and retry.`}</div>
            </div>
          </div>
        `),Error(t)}let t=await e.blob(),r=new Blob([t],{type:`application/pdf`}),i=URL.createObjectURL(r);clearInterval(p);try{if(d&&!d.closed){let e=d.document,t=e?.getElementById(`kspProgressFill`),n=e?.getElementById(`kspProgressVal`);t&&n&&(t.style.width=`100%`,n.innerText=`100%`)}}catch{}await new Promise(e=>setTimeout(e,60)),d&&!d.closed?(d.document.title=`${n}.pdf`,d.document.body.style.margin=`0`,d.document.body.style.padding=`0`,d.document.body.style.height=`100vh`,d.document.body.style.overflow=`hidden`,d.document.body.style.background=`#525659`,d.document.body.innerHTML=`<iframe src="${i}" type="application/pdf" style="width: 100%; height: 100%; border: none; display: block;" title="${n}"></iframe>`):window.open(i,`_blank`)}catch(e){throw clearInterval(p),console.error(`Failed to load authenticated PDF:`,e),e}};export{n as i,a as n,i as r,r as t};