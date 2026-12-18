let checkoutScript

function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve()
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => window.Razorpay
        ? resolve()
        : reject(new Error('Razorpay Checkout did not initialize'))
      script.onerror = () => reject(new Error('Could not load Razorpay Checkout'))
      document.head.appendChild(script)
    }).catch((error) => {
      checkoutScript = null
      throw error
    })
  }
  return checkoutScript
}

export async function openRazorpayCheckout({ keyId, order, guestName, restaurantName }) {
  await loadRazorpayCheckout()
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: keyId,
      amount: order.amount,
      currency: order.currency,
      name: restaurantName || 'Reddy',
      description: `Bill for ${guestName}`,
      order_id: order.id,
      handler: resolve,
      modal: {
        ondismiss: () => reject(new Error('Checkout closed. The bill is still unpaid.')),
      },
      theme: { color: '#214833' },
    })
    checkout.open()
  })
}
