$(document).ready(function () {
    // DataTable catégories
    var table = $('#categories-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ catégories",
            infoEmpty: "Aucun catégories trouvé",
            zeroRecords: "Aucun catégories trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Recherche pour catégories
    $('#search').on('keyup', function () {
        $('#categories-list').DataTable().search($(this).val()).draw();
        $('#subcategories-list').DataTable().search($(this).val()).draw();
    });

    // DataTable sous-catégories
    var tableSub = $('#subcategories-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ sous-catégories",
            infoEmpty: "Aucun sous-catégories trouvé",
            zeroRecords: "Aucun sous-catégories trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const categoriesList = document.querySelector('#categories-list');
    let selectedRow = null;

    function getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }

    // Fonction pour sélectionner une catégorie et charger ses sous-catégories
    function selectCategory(row) {
        if (selectedRow) selectedRow.classList.remove("row-selected");
        row.classList.add("row-selected");
        selectedRow = row;

        const categoryId = row.querySelector(".action.change")?.getAttribute("data-id") ||
            row.querySelector(".action.delete")?.getAttribute("data-id");
        const categoryName = row.querySelector("td:nth-child(2)").textContent.trim();

        document.getElementById('subcategory-name').textContent = categoryName;
        const addSubBtn = document.getElementById('add-subcategory');
        addSubBtn.setAttribute('data-id', categoryId);
        localStorage.setItem('selectedCategoryId', categoryId);

        // Charger les sous-catégories
        fetch(`/settings/catalog/subcategory/${categoryId}/all/`)
            .then(res => res.json())
            .then(data => {
                const tbody = document.getElementById('subcategories-tbody');
                tbody.innerHTML = '';
                data.subcategories.forEach(sub => {
                    const tr = document.createElement('tr');
                    tr.classList.add('subcategory-row');
                    tr.innerHTML = `
                        <td class="table-td">${sub.name}</td>
                        <td class="table-td">${sub.description || ''}</td>
                        <td class="text-center">
                            <a href="javascript:void(0)" class="action change-sub" data-id="${sub.id}">
                                <i class="fa-solid fa-pen-to-square action-icon"></i>
                            </a>
                            <a href="javascript:void(0)" class="action delete-sub" data-id="${sub.id}">
                                <i class="fas fa-trash action-icon"></i>
                            </a>
                        </td>
                    `;
                    tbody.appendChild(tr);
                });
                document.querySelector('.subcategory').style.display = 'flex';
            })
            .catch(err => console.error("Erreur lors de la récupération des sous-catégories :", err));
    }

    // Sélection au chargement si sauvegardé
    const savedId = localStorage.getItem('selectedCategoryId');
    if (savedId) {
        const row = categoriesList.querySelector(`.action.change[data-id="${savedId}"]`)?.closest('tr.categories-row');
        if (row) selectCategory(row);
    }

    // Gestion clic sur catégories
    if (categoriesList) {
        categoriesList.addEventListener('click', function (event) {
            const row = event.target.closest("tr.categories-row");
            if (!row) return;

            // Suppression catégorie
            if (event.target.closest('.delete')) {
                const categoryId = event.target.closest('.delete').getAttribute('data-id');
                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer cette catégorie ?',
                    html: 'Cette action est irréversible.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-la !',
                    cancelButtonText: 'Non, annulez !',
                    reverseButtons: true,
                    customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', title: 'my-title-class', htmlContainer: 'my-html-class' }
                }).then((result) => {
                    if (result.isConfirmed) {
                        Swal.fire('Catégorie supprimée !', '', 'success').then(() => {
                            window.location.href = `/settings/catalog/category/${categoryId}/delete/`;
                        });
                    }
                });
                return;
            }

            // Modification catégorie
            if (event.target.closest('.change')) {
                const categoryId = event.target.closest('.change').getAttribute('data-id');
                fetch(`/settings/catalog/category/${categoryId}/get/`)
                    .then(res => res.json())
                    .then(res => {
                        if (!res.success) return Swal.fire("Erreur", res.error || "Impossible de charger la catégorie", "error");
                        const category = res.category;

                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Modification d’une catégorie</legend>
                                        <div class="form-group">
                                            <label for="icon">Icône</label>
                                            <div class="input-icon">
                                                <i class="${category.icon || 'fa-solid fa-user'}" id="icon-preview"></i>
                                                <i class="fa-solid fa-search"></i>
                                                <input type="text" id="icon" class="form-control" value="${category.icon || ''}" placeholder="Ex : fa-solid fa-gear">
                                            </div>
                                        </div>
                                        <div class="form-group">
                                            <label for="type">Classe de catégorie</label>
                                            <select id="type" class="form-select">
                                                <option value="Produit" ${category.type === 'Produit' ? 'selected' : ''}>Produit</option>
                                                <option value="Dépense" ${category.type === 'Dépense' ? 'selected' : ''}>Dépense</option>
                                                <option value="Service" ${category.type === 'Service' ? 'selected' : ''}>Service</option>
                                            </select>
                                        </div>
                                        <div class="form-group">
                                            <label for="name">Nom de la catégorie</label>
                                            <input type="text" id="name" class="form-control" value="${category.name || ''}">
                                        </div>
                                        <div class="form-group">
                                            <label for="description">Description</label>
                                            <textarea id="description" class="form-control">${category.description || ''}</textarea>
                                        </div>
                                    </fieldset>
                                </div>
                            `,
                            focusConfirm: false,
                            showCancelButton: true,
                            confirmButtonText: "Enregistrer",
                            cancelButtonText: "Annuler",
                            reverseButtons: true,
                            customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                            didOpen: () => {
                                const iconInput = document.getElementById("icon");
                                const iconPreview = document.getElementById("icon-preview");
                                iconInput.addEventListener("input", () => {
                                    iconPreview.className = iconInput.value.trim() || "fa-solid fa-user";
                                });
                            },
                            preConfirm: () => ({
                                icon: document.getElementById('icon').value,
                                type: document.getElementById('type').value,
                                name: document.getElementById('name').value,
                                description: document.getElementById('description').value
                            })
                        }).then(result => {
                            if (result.isConfirmed) {
                                fetch(`/settings/catalog/category/${categoryId}/change/`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json", "X-CSRFToken": getCookie("csrftoken") },
                                    body: JSON.stringify(result.value)
                                })
                                    .then(res => res.json())
                                    .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                                    .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
                            }
                        });
                    });
                return;
            }

            // Gestion sélection / désélection
            if (selectedRow === row) {
                selectedRow.classList.remove("row-selected");
                selectedRow = null;
                document.getElementById('subcategory-name').textContent = '';
                document.getElementById('subcategories-tbody').innerHTML = '';
                document.querySelector('.subcategory').style.display = 'none';
                localStorage.removeItem('selectedCategoryId');
            } else {
                selectCategory(row);
            }
        });
    }

    // Ajouter catégorie
    const addCategory = document.getElementById('add-category');
    if (addCategory) {
        addCategory.addEventListener("click", () => {
            Swal.fire({
                html: `
                    <div class="add-category">
                        <fieldset>
                            <legend>Création d’un nouveau catégorie</legend>
                            <div class="form-group">
                                <label for="icon">Icône</label>
                                <div class="input-icon">
                                    <i class="fa-solid fa-user" id="icon-preview"></i>
                                    <i class="fa-solid fa-search"></i>
                                    <input type="text" id="icon" class="form-control" placeholder="Ex : fa-solid fa-gear">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="type">Classe de catégorie</label>
                                <select id="type" class="form-select">
                                    <option value="Produit">Produit</option>
                                    <option value="Dépense">Dépense</option>
                                    <option value="Service">Service</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="name">Nom catégorie </label>
                                <input type="text" id="name" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="description">Description</label>
                                <textarea id="description" class="form-control"></textarea>
                            </div>
                        </fieldset>
                    </div>
                `,
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: "Enregistrer",
                cancelButtonText: "Annuler",
                reverseButtons: true,
                customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                didOpen: () => {
                    const iconInput = document.getElementById("icon");
                    const iconPreview = document.getElementById("icon-preview");
                    iconInput.addEventListener("input", () => {
                        iconPreview.className = iconInput.value.trim() || "fa-solid fa-user";
                    });
                },
                preConfirm: () => ({
                    icon: document.getElementById('icon').value,
                    type: document.getElementById('type').value,
                    name: document.getElementById('name').value,
                    description: document.getElementById('description').value
                })
            }).then(result => {
                if (result.isConfirmed) {
                    fetch("/settings/catalog/category/add/", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", "X-CSRFToken": getCookie("csrftoken") },
                        body: JSON.stringify(result.value)
                    })
                        .then(res => res.json())
                        .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                        .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
                }
            });
        });
    }

    // Ajouter sous-catégorie
    const addSubCategory = document.getElementById('add-subcategory');
    if (addSubCategory) {
        addSubCategory.addEventListener("click", () => {
            if (!selectedRow) return Swal.fire("Erreur", "Veuillez sélectionner une catégorie", "error");
            const categoryId = selectedRow.querySelector(".action.change")?.getAttribute("data-id");

            Swal.fire({
                html: `
                    <div class="add-category">
                        <fieldset>
                            <legend>Création d’un nouveau sous-catégorie</legend>
                            <div class="form-group">
                                <label for="name">Nom de sous-catégorie</label>
                                <input type="text" id="name" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="description">Description</label>
                                <textarea id="description" class="form-control"></textarea>
                            </div>
                        </fieldset>
                    </div>
                `,
                focusConfirm: false,
                showCancelButton: true,
                confirmButtonText: "Enregistrer",
                cancelButtonText: "Annuler",
                reverseButtons: true,
                customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                preConfirm: () => ({
                    name: document.getElementById('name').value,
                    description: document.getElementById('description').value
                })
            }).then(result => {
                if (result.isConfirmed) {
                    fetch(`/settings/catalog/subcategory/${categoryId}/add/`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json", "X-CSRFToken": getCookie("csrftoken") },
                        body: JSON.stringify(result.value)
                    })
                        .then(res => res.json())
                        .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                        .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
                }
            });
        });
    }

    const subcategoriesList = document.querySelector('#subcategories-list');
    if (subcategoriesList) {
        subcategoriesList.addEventListener('click', function (event) {
            // Suppression catégorie
            if (event.target.closest('.delete-sub')) {
                const subcategoryId = event.target.closest('.delete-sub').getAttribute('data-id');
                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer cette sous-catégorie ?',
                    html: 'Cette action est irréversible.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-la !',
                    cancelButtonText: 'Non, annulez !',
                    reverseButtons: true,
                    customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', title: 'my-title-class', htmlContainer: 'my-html-class' }
                }).then((result) => {
                    if (result.isConfirmed) {
                        Swal.fire('Sous-catégorie supprimée !', '', 'success').then(() => {
                            window.location.href = `/settings/catalog/subcategory/${subcategoryId}/delete/`;
                        });
                    }
                });
                return;
            }


            // Modification catégorie
            if (event.target.closest('.change-sub')) {
                const subcategoryId = event.target.closest('.change-sub ').getAttribute('data-id');
                fetch(`/settings/catalog/subcategory/${subcategoryId}/get/`)
                    .then(res => res.json())
                    .then(res => {
                        if (!res.success) return Swal.fire("Erreur", res.error || "Impossible de charger le sous-catégorie", "error");
                        const subcategory = res.subcategory;

                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Modification d’une sous-catégorie</legend>
                                        <div class="form-group">
                                            <label for="name">Nom de la catégorie</label>
                                            <input type="text" id="name" class="form-control" value="${subcategory.name || ''}">
                                        </div>
                                        <div class="form-group">
                                            <label for="description">Description</label>
                                            <textarea id="description" class="form-control">${subcategory.description || ''}</textarea>
                                        </div>
                                    </fieldset>
                                </div>
                            `,
                            focusConfirm: false,
                            showCancelButton: true,
                            confirmButtonText: "Enregistrer",
                            cancelButtonText: "Annuler",
                            reverseButtons: true,
                            customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                            preConfirm: () => ({
                                name: document.getElementById('name').value,
                                description: document.getElementById('description').value
                            })
                        }).then(result => {
                            if (result.isConfirmed) {
                                fetch(`/settings/catalog/subcategory/${subcategoryId}/change/`, {
                                    method: "POST",
                                    headers: { "Content-Type": "application/json", "X-CSRFToken": getCookie("csrftoken") },
                                    body: JSON.stringify(result.value)
                                })
                                    .then(res => res.json())
                                    .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                                    .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
                            }
                        });
                    });
                return;
            }
        });
    }
});
