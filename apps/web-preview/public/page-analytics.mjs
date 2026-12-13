import {initializeConsentedPageAnalytics} from './analytics.mjs?v=20261213-coverage';
const ready=initializeConsentedPageAnalytics();
document.addEventListener('click',event=>{
  const link=event.target.closest?.('a');
  if(!link)return;
  const href=link.getAttribute('href');
  const action=href==='/'?'return_home':href==='/privacy.html'?'open_privacy':href?.startsWith('/?')?'seo_search':link.closest('.offers')?'seo_original':null;
  if(action)void ready.then(controller=>controller.track('ui_action',{action}));
});
