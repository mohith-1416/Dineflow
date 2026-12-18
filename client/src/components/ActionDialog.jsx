import { useState } from 'react'
import { Minus, Plus, Trash2, X } from 'lucide-react'
import { formatCurrency } from '../utils/currency'

const titles = {
  order: 'Start a new order',
  table: 'Add a table',
  menu: 'Add a menu item',
  reservation: 'Add a reservation',
  inventory: 'Add inventory item',
  payment: 'Complete payment',
  staff: 'Add a team member',
  seat: 'Seat reservation',
}

function localDateTime() {
  const date = new Date(Date.now() + 60 * 60 * 1000)
  date.setMinutes(0, 0, 0)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default function ActionDialog({ kind, data, onClose, onSubmit, initialTableId = '', initialMenuItemId = '', existingOrderId = '' }) {
  const [values, setValues] = useState({
    capacity: 2,
    partySize: 2,
    startsAt: localDateTime(),
    quantity: 1,
    unitCost: '',
    reorderLevel: 5,
    unit: 'portions',
    role: 'waiter',
    paymentMethod: 'razorpay',
    guestName: 'Walk-in',
    tableId: initialTableId,
    existingOrderId,
  })
  const [cart, setCart] = useState([])
  const [selectedDishId, setSelectedDishId] = useState(initialMenuItemId)
  const [dishQuantity, setDishQuantity] = useState(1)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const update = (event) => setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
  const addDish = () => {
    if (!selectedDishId || Number(dishQuantity) < 1 || Number(dishQuantity) > 100) return
    setCart((current) => {
      const existing = current.find((item) => item.menuItemId === selectedDishId)
      if (existing) return current.map((item) => item.menuItemId === selectedDishId ? { ...item, quantity: Math.min(100, item.quantity + Number(dishQuantity)) } : item)
      return [...current, { menuItemId: selectedDishId, quantity: Number(dishQuantity) }]
    })
    setDishQuantity(1)
  }
  const adjustDish = (menuItemId, adjustment) => setCart((current) => current
    .map((item) => item.menuItemId === menuItemId ? { ...item, quantity: Math.min(100, item.quantity + adjustment) } : item)
    .filter((item) => item.quantity > 0))
  const selectedTable = data.tables.find((table) => table.recordId === values.tableId)
  const existingOrder = data.orders.find((order) => order.recordId === values.existingOrderId)
  const paymentOrder = kind === 'payment' ? data.orders.find((order) => order.recordId === data.orderId) : null
  const cartTotal = cart.reduce((total, entry) => {
    const item = data.menu.find((menuItem) => menuItem.recordId === entry.menuItemId)
    return total + (item ? Number(item.price.replace(/[^\d.]/g, '')) * entry.quantity : 0)
  }, 0)
  const fields = {
    order: [
      values.existingOrderId
        ? <label key="tableId">Table<input readOnly value={`${existingOrder?.table || 'Active table'} · existing order`} /></label>
        : <label key="tableId">Table<select name="tableId" required value={values.tableId || ''} onChange={update}><option value="" disabled>Choose an available table</option>{data.tables.filter((table) => ['Available', 'Reserved'].includes(table.status) && table.seats >= Number(values.partySize || 1)).map((table) => <option key={table.recordId} value={table.recordId}>T-{table.number} · {table.seats} seats · {table.status}</option>)}</select></label>,
      <label key="guestName">Guest name<input name="guestName" readOnly={Boolean(values.existingOrderId)} maxLength="100" value={existingOrder?.guest || values.guestName || ''} onChange={update} /></label>,
      <label key="partySize">Covers<input type="number" name="partySize" readOnly={Boolean(values.existingOrderId)} min="1" max="30" required value={existingOrder?.partySize || values.partySize} onChange={update} /></label>,
      <label className="dialog-full" key="specialInstructions">Special instructions<textarea name="specialInstructions" maxLength="500" value={values.specialInstructions || ''} onChange={update} /></label>,
    ],
    table: [
      <label key="number">Table number<input name="number" required placeholder="T-13" value={values.number || ''} onChange={update} /></label>,
      <label key="capacity">Seats<input type="number" name="capacity" min="1" max="30" required value={values.capacity} onChange={update} /></label>,
    ],
    menu: [
      <label key="name">Dish name<input name="name" required maxLength="120" value={values.name || ''} onChange={update} /></label>,
      <label key="category">Category<input name="category" required maxLength="60" placeholder="Mains" value={values.category || ''} onChange={update} /></label>,
      <label key="price">Price (INR)<input type="number" name="price" min="0" step="0.01" required value={values.price || ''} onChange={update} /></label>,
      <label key="description" className="dialog-full">Description<textarea name="description" maxLength="500" value={values.description || ''} onChange={update} /></label>,
    ],
    reservation: [
      <label key="name">Guest name<input name="name" required maxLength="100" value={values.name || ''} onChange={update} /></label>,
      <label key="partySize">Party size<input type="number" name="partySize" min="1" max="30" required value={values.partySize} onChange={update} /></label>,
      <label key="email">Email<input type="email" name="email" value={values.email || ''} onChange={update} /></label>,
      <label key="phone">Phone<input type="tel" name="phone" value={values.phone || ''} onChange={update} /></label>,
      <label key="startsAt" className="dialog-full">Date and time<input type="datetime-local" name="startsAt" required value={values.startsAt} onChange={update} /></label>,
    ],
    inventory: [
      <label key="name">Item name<input name="name" required maxLength="120" value={values.name || ''} onChange={update} /></label>,
      <label key="unit">Unit<input name="unit" required maxLength="30" value={values.unit} onChange={update} /></label>,
      <label key="unitCost">Cost per unit (INR)<input type="number" name="unitCost" min="0" step="0.01" required value={values.unitCost} onChange={update} /></label>,
      <label key="quantity">On hand<input type="number" name="quantity" min="0" step="0.1" required value={values.quantity} onChange={update} /></label>,
      <label key="reorderLevel">Reorder level<input type="number" name="reorderLevel" min="0" step="0.1" required value={values.reorderLevel} onChange={update} /></label>,
    ],
    payment: [
      <label className="dialog-full" key="paymentMethod">Payment method<select name="paymentMethod" value={values.paymentMethod} onChange={update}><option value="razorpay">Pay online with Razorpay</option><option value="cash">Record cash payment</option><option value="card">Record card terminal payment</option><option value="upi">Record UPI payment</option></select><span className="field-hint">{values.paymentMethod === 'razorpay' ? 'Razorpay opens a secure INR checkout. The bill is marked paid only after the server verifies and captures the payment.' : 'This records a payment already received outside Dineflow.'}</span></label>,
    ],
    seat: [
      <label className="dialog-full" key="tableId">Table<select name="tableId" required value={values.tableId || ''} onChange={update}><option value="" disabled>Choose an available table</option>{data.tables.filter((table) => ['Available', 'Reserved'].includes(table.status)).map((table) => <option key={table.recordId} value={table.recordId}>T-{table.number} · {table.seats} seats</option>)}</select></label>,
    ],
    staff: [
      <label key="name">Full name<input name="name" required maxLength="100" value={values.name || ''} onChange={update} /></label>,
      <label key="email">Email<input type="email" name="email" required value={values.email || ''} onChange={update} /></label>,
      <label className="dialog-full" key="role">Role<select name="role" value={values.role} onChange={update}><option value="waiter">Waiter</option><option value="kitchen">Kitchen</option><option value="admin">Administrator</option></select></label>,
      <label className="dialog-full" key="password">Temporary password<input type="password" name="password" minLength="12" required autoComplete="new-password" value={values.password || ''} onChange={update} /><span className="field-hint">Use at least 12 characters. Share it securely with the team member.</span></label>,
    ],
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await onSubmit(kind === 'order' ? { ...values, items: cart } : values)
      onClose()
    } catch (submitError) {
      setError(submitError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-heading"><div><p className="panel-kicker">DINEFLOW WORKSPACE</p><h2 id="dialog-title">{kind === 'order' && existingOrderId ? 'Add items to order' : titles[kind]}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>
        <form className="dialog-form" onSubmit={submit}>
          <div className="dialog-fields">{fields[kind]}</div>
          {kind === 'payment' && paymentOrder && data.bill && <section className="bill-summary" aria-label="Bill summary">
            <div className="bill-summary-heading"><strong>Bill for {paymentOrder.guest}</strong><span>{paymentOrder.id} · {paymentOrder.table}</span></div>
            <div className="bill-summary-items">{paymentOrder.raw.items.map((item, index) => <div key={`${item.name}-${index}`}><span>{item.name} × {item.quantity}</span><strong>{formatCurrency(item.price * item.quantity)}</strong></div>)}</div>
            <div className="bill-summary-totals">
              <div><span>Subtotal</span><strong>{formatCurrency(data.bill.subtotal)}</strong></div>
              <div><span>Service charge</span><strong>{formatCurrency(data.bill.serviceCharge)}</strong></div>
              <div><span>Tax</span><strong>{formatCurrency(data.bill.tax)}</strong></div>
              {data.bill.discount > 0 && <div><span>Discount</span><strong>−{formatCurrency(data.bill.discount)}</strong></div>}
              <div className="bill-summary-total"><span>Total due</span><strong>{formatCurrency(data.bill.total)}</strong></div>
            </div>
          </section>}
          {kind === 'order' && <section className="order-builder">
            <div className="order-builder-heading"><div><strong>Build the order</strong><span>Select dishes and quantities for the table.</span></div><span className="order-cover-count">{values.partySize} covers</span></div>
            {selectedTable && Number(values.partySize) > selectedTable.seats && <p className="dialog-error">T-{selectedTable.number} only seats {selectedTable.seats}. Select a larger table or reduce the covers.</p>}
            <div className="dish-picker">
              <select aria-label="Choose a dish" value={selectedDishId} onChange={(event) => setSelectedDishId(event.target.value)}><option value="">Choose from today’s menu</option>{data.menu.filter((item) => item.available).map((item) => <option key={item.recordId} value={item.recordId}>{item.name} · {item.price}</option>)}</select>
              <input aria-label="Dish quantity" type="number" min="1" max="100" value={dishQuantity} onChange={(event) => setDishQuantity(event.target.value)} />
              <button type="button" className="button button-primary button-small" disabled={!selectedDishId || Number(dishQuantity) < 1 || Number(dishQuantity) > 100} onClick={addDish}><Plus size={14} /> Add</button>
            </div>
            <div className="order-cart">
              {cart.map((entry) => {
                const item = data.menu.find((menuItem) => menuItem.recordId === entry.menuItemId)
                if (!item) return null
                return <div className="order-cart-row" key={entry.menuItemId}>
                  <div className="order-cart-dish"><strong>{item.name}</strong><span>{item.price} each</span></div>
                  <div className="cart-quantity"><button type="button" aria-label={`Remove one ${item.name}`} onClick={() => adjustDish(entry.menuItemId, -1)}><Minus size={13} /></button><strong>{entry.quantity}</strong><button type="button" aria-label={`Add one ${item.name}`} disabled={entry.quantity >= 100} onClick={() => adjustDish(entry.menuItemId, 1)}><Plus size={13} /></button></div>
                  <strong className="cart-line-total">{formatCurrency(Number(item.price.replace(/[^\d.]/g, '')) * entry.quantity)}</strong>
                  <button type="button" className="cart-remove" aria-label={`Remove ${item.name}`} onClick={() => setCart((current) => current.filter((dish) => dish.menuItemId !== entry.menuItemId))}><Trash2 size={14} /></button>
                </div>
              })}
              {cart.length === 0 && <p className="cart-empty">Your order is empty. Add a dish to get started.</p>}
            </div>
            <div className="order-cart-total"><span>{cart.reduce((sum, item) => sum + item.quantity, 0)} items · {existingOrder?.table || (selectedTable ? `T-${selectedTable.number}` : 'Table not selected')}</span><strong>{formatCurrency(cartTotal)}</strong></div>
          </section>}
          {error && <p className="dialog-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-secondary" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving || (kind === 'payment' && (!paymentOrder || !data.bill)) || (kind === 'order' && (!cart.length || (!values.existingOrderId && (!values.tableId || Number(values.partySize) > (selectedTable?.seats || 0)))))}>{saving ? 'Processing…' : kind === 'payment' ? values.paymentMethod === 'razorpay' ? `Pay ${formatCurrency(data.bill?.total || 0)}` : `Record ${formatCurrency(data.bill?.total || 0)}` : kind === 'order' && values.existingOrderId ? 'Send items to kitchen' : kind === 'order' ? 'Send to kitchen' : 'Save'}</button></div>
        </form>
      </section>
    </div>
  )
}
