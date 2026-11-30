const picker = document.getElementById('studio-theme')
const key = 'jiujiu-studio-theme'
let saved
try { saved = localStorage.getItem(key) } catch {}

function applyTheme(value) {
  const theme = Array.from(picker.options).some(option => option.value === value) ? value : 'ice'
  document.documentElement.dataset.theme = theme
  picker.value = theme
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()
}

applyTheme(saved)
picker.addEventListener('change', () => {
  applyTheme(picker.value)
  try { localStorage.setItem(key, picker.value) } catch {}
})
