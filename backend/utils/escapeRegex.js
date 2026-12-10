// Escapes user input so it can be used inside a RegExp literally.
export default function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
