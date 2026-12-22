/** Loads the Razorpay payment window once. A failed attempt can be repeated. */
export const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.onload = resolve;
  script.onerror = () => {
    script.remove();
    reject(new Error('We couldn’t open the payment window. Check your internet and try again.'));
  };
  document.body.appendChild(script);
});
