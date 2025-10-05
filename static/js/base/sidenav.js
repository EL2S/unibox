document.addEventListener('DOMContentLoaded', function () {
    const sidenavItems = document.querySelectorAll('.sidenav .sidenav-item');
    const currentUrl = window.location.pathname; // par exemple "/user/details/1/"

    sidenavItems.forEach(function (item) {
        const dataId = item.getAttribute('data-id'); // ex : "user", "salespos", etc.

        // Vérifie si l'URL commence par "/{data-id}/"
        if (currentUrl.startsWith('/' + dataId + '/')) {
            item.classList.add('active-sidenav');
        } else {
            item.classList.remove('active-sidenav');
        }
    });
});
