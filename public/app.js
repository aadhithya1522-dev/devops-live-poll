const form = document.querySelector('#poll-form'), feedback = document.querySelector('#feedback');
const button = form.querySelector('button'), buttonLabel = button.querySelector('.button-label');
let id = localStorage.devopsPollBrowserId; if (!id) { id = crypto.randomUUID(); localStorage.devopsPollBrowserId = id; }
function showFeedback(kind, title, detail) {
  feedback.className = `poll-feedback ${kind}`; feedback.replaceChildren();
  const icon = document.createElement('span'); icon.className = 'feedback-icon'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = kind === 'success' ? '✓' : 'i';
  const content = document.createElement('span'), heading = document.createElement('strong'), description = document.createElement('span');
  heading.textContent = title; description.textContent = detail; content.append(heading, description); feedback.append(icon, content); feedback.hidden = false;
}
form.addEventListener('change', () => { button.classList.remove('submitted'); buttonLabel.textContent = 'Submit vote'; });
form.addEventListener('submit', async event => {
  event.preventDefault(); const answer = new FormData(form).get('answer');
  if (!answer) { showFeedback('notice', 'Pick an answer first', 'Choose one option, then submit your vote.'); return; }
  button.disabled = true; button.classList.remove('submitted'); buttonLabel.textContent = 'Submitting…'; feedback.hidden = true;
  try {
    const response = await fetch('/api/vote', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({answer,browserId:id})});
    if (response.ok) { button.classList.add('submitted'); buttonLabel.textContent = 'Submitted'; showFeedback('success', 'Your vote was recorded.', 'Thanks for sharing your perspective.'); }
    else if (response.status === 409) { buttonLabel.textContent = 'Submit vote'; showFeedback('notice', 'You’ve already voted', 'This browser has already submitted a response.'); }
    else { buttonLabel.textContent = 'Submit vote'; showFeedback('notice', 'Voting isn’t available right now', 'Please try again in a moment.'); }
  } catch { buttonLabel.textContent = 'Submit vote'; showFeedback('notice', 'Couldn’t connect just now', 'Please check your connection and try again.'); }
  finally { button.disabled = false; }
});
