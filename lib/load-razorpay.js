/** Loads the Razorpay payment window once. A failed or stalled attempt can be repeated. */
export const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const script = document.createElement('script');
  const fail = () => {
    clearTimeout(timer);
    script.remove();
    reject(new Error('We couldn’t open the payment window. Check your internet and try again.'));
  };
  const timer = setTimeout(fail, 20_000); // a stalled download never reports an error
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = () => { clearTimeout(timer); resolve(); };
  script.onerror = fail;
  document.body.appendChild(script);
});
