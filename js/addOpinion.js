export default function processOpnFrmData(event) {
    event.preventDefault();

    const form = event.target;
    const name = document.getElementById('visitor-name').value.trim();
    const email = document.getElementById('visitor-email').value.trim();
    const imageUrl = document.getElementById('image-url').value.trim();
    const satisfaction = document.querySelector('input[name="satisfaction"]:checked')?.value;
    const interests = Array.from(document.querySelectorAll('input[name="interest"]:checked'))
        .map(cb => {
            if (cb.value === "Elektromobily Škoda") return "Elektromobily Škoda";
            if (cb.value === "Benzínové modely") return "Benzínové modely";
            if (cb.value === "Dieselové modely") return "Dieselové modely";
            return cb.value;
        });
    const feedbackText = document.getElementById('feedback-text').value.trim();
    const keywords = document.getElementById('keywords').value.trim();
    const willReturn = document.getElementById('willReturnElm').checked;

    if (!name || !email || !satisfaction || !feedbackText) {
        alert('Vyplňte všetky povinné polia!');
        return;
    }

    const satisfactionText = {
        high: "Veľmi spokojný",
        medium: "Mierne spokojný",
        low: "Nie som spokojný"
    }[satisfaction];

    const newOpinion = {
        name, email, imageUrl: imageUrl || null,
        satisfaction, satisfactionText,
        interests: interests.length ? interests : null,
        feedbackText,
        keywords: keywords || null,
        willReturn,
        created: new Date()
    };

    let opinions = [];
    if (localStorage.mySkodaFeedback) {
        opinions = JSON.parse(localStorage.mySkodaFeedback);
    }
    opinions.push(newOpinion);
    localStorage.mySkodaFeedback = JSON.stringify(opinions);

    alert(`Ďakujeme, ${name}! Váš názor bol uložený.`);
    form.reset();
    window.location.hash = "#opinions";
}