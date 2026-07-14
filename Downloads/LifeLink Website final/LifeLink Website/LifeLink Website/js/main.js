/* ==========================================================================
   main.js — Landing page interactivity
   ========================================================================== */

// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
if(navToggle){
  navToggle.addEventListener('click', () => navLinks.classList.toggle('open'));
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));
}

// FAQ accordion
document.querySelectorAll('.faq-item').forEach(item => {
  const q = item.querySelector('.faq-q');
  const a = item.querySelector('.faq-a');
  q.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(other => {
      other.classList.remove('open');
      other.querySelector('.faq-a').style.maxHeight = null;
    });
    if(!isOpen){
      item.classList.add('open');
      a.style.maxHeight = a.scrollHeight + 'px';
    }
  });
});

// Reveal on scroll
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if(entry.isIntersecting){ entry.target.classList.add('visible'); revealObserver.unobserve(entry.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// Landing contact form
const landingContactForm = document.getElementById('landingContactForm');
if(landingContactForm){
  landingContactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = landingContactForm.querySelector('input[type="text"]').value.trim();
    const email = landingContactForm.querySelector('input[type="email"]').value.trim();
    const message = landingContactForm.querySelector('textarea').value.trim();

    try{
      await DB.addMessage({
        name: name,
        email: email,
        subject: 'Website Contact',
        message: message,
        source: 'website'
      });
      showToast('Message sent! Our team will get back to you shortly.', 'success');
      landingContactForm.reset();
    } catch(err){
      showToast('Failed to send message. Please try again.', 'error');
    }
  });
}
