
async function loadPage(page) {
  const response = await fetch(`pages/${page}/${page}.html`);
  const html = await response.text();

  document.getElementById(`${page}`).innerHTML = html;
}

window.onload = function () {
    loadPage('home');
}

