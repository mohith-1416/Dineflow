export function publish(req, event, payload) {
  req.app.get('io')?.emit(event, payload)
}
