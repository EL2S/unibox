document.addEventListener('DOMContentLoaded', function () {
    const navItems = document.querySelectorAll('.navbar-nav .nav-item .nav-link');  // On sélectionne les éléments nav-link
    const currentUrl = window.location.pathname;

    navItems.forEach(function (link) {
        const linkHref = link.getAttribute('href');

        // Vérifie si le href est défini et que l'URL actuelle commence par ce href
        if (linkHref && currentUrl.startsWith(linkHref)) {
            link.classList.add('active');  // Ajoute la classe active sur le lien
        } else {
            link.classList.remove('active');  // Retire la classe active si elle ne correspond pas
        }
    });
});
