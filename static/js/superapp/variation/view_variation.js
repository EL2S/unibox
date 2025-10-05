$(document).ready(function () {
    var table = $('#variations-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ variations",
            infoEmpty: "Aucune variation trouvée",
            zeroRecords: "Aucune variation trouvée",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });
    $('#search').on('keyup', function () {
        $('#variations-list').DataTable().search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const variationsList = document.querySelector('#variations-list');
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

    function selectVariation(row) {
        if (selectedRow) selectedRow.classList.remove("row-selected");
        row.classList.add("row-selected");
        selectedRow = row;

        const variationId = row.querySelector(".action.change")?.dataset.id ||
            row.querySelector(".action.delete")?.dataset.id;

        const variationDisplayMode = row.querySelector(".action.change")?.dataset.display ||
            row.querySelector(".action.delete")?.dataset.display || '';

        localStorage.setItem('selectedVariationId', variationId);

        fetch(`/settings/catalog/variation/${variationId}/all/`)
            .then(res => res.json())
            .then(data => {
                const list = document.getElementById('attributes-list');

                list.innerHTML = `
                    <div class="form-group">
                        <label for="display_mode">Mode d’affichage des attributs</label>
                        <select id="display_mode" class="form-select" disabled>
                            <option value="Liste déroulante">Liste déroulante</option>
                            <option value="Bouton">Bouton</option>
                            <option value="Image">Image</option>
                            <option value="Couleur">Couleur</option>
                        </select>
                    </div>
                    <div id="attributes-container" class="mt-2"></div>
                    <div id="add-attribute" class="add-attribute-div mt-2" style="cursor:pointer; color:#0d6efd;">
                        + Ajouter un attribut
                    </div>
                `;

                const selectMode = document.getElementById('display_mode');
                if (variationDisplayMode) {
                    selectMode.value = variationDisplayMode;
                }

                const attributesContainer = document.getElementById('attributes-container');
                const addDiv = document.getElementById('add-attribute');
                const displayMode = selectMode.value;

                if (data.attributes && data.attributes.length > 0) {
                    if (displayMode === 'Liste déroulante') {
                        const div = document.createElement('div');
                        div.classList.add("form-group");

                        const select = document.createElement('select');
                        select.classList.add("form-select");

                        div.appendChild(select);

                        data.attributes.forEach(attr => {
                            const option = document.createElement('option');
                            option.value = attr.name;
                            option.textContent = attr.name;
                            select.appendChild(option);
                        });

                        attributesContainer.appendChild(div);

                    } else if (displayMode === 'Bouton') {
                        data.attributes.forEach(attr => {
                            const div = document.createElement('div');
                            div.classList.add("attribute-item", "mb-2", "p-2", "border", "rounded");
                            div.innerHTML = `<span><strong>${attr.name}</strong></span>`;
                            attributesContainer.appendChild(div);
                        });
                    } else if (displayMode === 'Image') {
                        data.attributes.forEach(attr => {
                            const div = document.createElement('div');
                            div.classList.add("attribute-item", "mb-2", "p-2", "border", "rounded");
                            div.innerHTML = `<img src="/media/${attr.name}" alt="Attribut" class="img-thumbnail" style="width:60px; height:60px;">`;
                            attributesContainer.appendChild(div);
                        });

                    } else if (displayMode === 'Couleur') {
                        data.attributes.forEach(attr => {
                            const div = document.createElement('div');
                            div.classList.add("mb-2", "p-2");

                            // Vérifie si c’est une couleur hex (#xxxxxx ou #xxx)
                            if (/^#([0-9A-F]{3}){1,2}$/i.test(attr.name)) {
                                div.innerHTML = `
                                    <span style="
                                        cursor: pointer;
                                        display:inline-block; 
                                        width:25px; 
                                        height:25px; 
                                        border:1px solid #ccc; 
                                        border-radius:5px; 
                                        background:${attr.name}">
                                    </span>
                                `;
                            } else {
                                // Sinon affiche le texte de l'attribut
                                div.innerHTML = `<span><strong>${attr.name}</strong></span>`;
                            }

                            attributesContainer.appendChild(div);
                        });

                    }
                } else {
                    attributesContainer.innerHTML = `<div class="text-muted">Aucun attribut trouvé.</div>`;
                }

                addDiv.addEventListener('click', () => {
                    const mode = selectMode.value;

                    // Texte / Bouton / Liste
                    if (mode === 'Liste déroulante' || mode === 'Bouton') {
                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Création d’un nouvel attribut</legend>
                                        <div class="form-group">
                                            <label>Nom attribut</label>
                                            <input type="text" id="value" class="form-control">
                                        </div>
                                    </fieldset>
                                </div>
                            `,
                            focusConfirm: false,
                            showCancelButton: true,
                            confirmButtonText: "Enregistrer",
                            cancelButtonText: "Annuler",
                            customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                            preConfirm: () => ({ name: document.getElementById('value').value })
                        }).then(result => {
                            if (result.isConfirmed) {
                                fetch(`/settings/catalog/attribut/${variationId}/add/`, {
                                    method: "POST",
                                    headers: {
                                        "Content-Type": "application/json",
                                        "X-CSRFToken": getCookie("csrftoken")
                                    },
                                    body: JSON.stringify(result.value)
                                }).then(res => res.json())
                                    .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error, "error"));
                            }
                        });

                    } else if (mode === 'Image') {
                        // Image : on envoie seulement le fichier
                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Création d’un nouvel attribut</legend>
                                        <div class="form-group">
                                            <label>Image attribut</label>
                                            <input type="file" id="image" class="form-control" accept="image/*">
                                        </div>
                                    </fieldset>
                                </div>
                            `
                            ,
                            focusConfirm: false,
                            showCancelButton: true,
                            confirmButtonText: "Enregistrer",
                            cancelButtonText: "Annuler",
                            customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                            preConfirm: () => {
                                const imageFile = document.getElementById('image').files[0];
                                if (!imageFile) Swal.showValidationMessage("Veuillez choisir une image");
                                return { imageFile };
                            }
                        }).then(result => {
                            if (result.isConfirmed) {
                                const formData = new FormData();
                                formData.append("image", result.value.imageFile);

                                fetch(`/settings/catalog/attribut/${variationId}/add/`, {
                                    method: "POST",
                                    headers: { "X-CSRFToken": getCookie("csrftoken") },
                                    body: formData
                                }).then(res => res.json())
                                    .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error, "error"));
                            }
                        });

                    } else if (mode === 'Couleur') {
                        // Couleur avec Spectrum
                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Création d’un nouvel attribut</legend>
                                        <div class="form-group">
                                            <label>Choisir une couleur</label>
                                            <input type="text" id="value" class="form-control">
                                        </div>
                                    </fieldset>
                                </div>
                            `
                            ,
                            didOpen: () => {
                                $("#value").spectrum({
                                    showInput: true,
                                    preferredFormat: "hex",
                                    showPalette: true,
                                    allowEmpty: false,
                                    showAlpha: true
                                });
                            },
                            focusConfirm: false,
                            showCancelButton: true,
                            confirmButtonText: "Enregistrer",
                            cancelButtonText: "Annuler",
                            customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel', actions: 'swal-actions-right' },
                            preConfirm: () => ({ name: document.getElementById('value').value })
                        }).then(result => {
                            if (result.isConfirmed) {
                                fetch(`/settings/catalog/attribut/${variationId}/add/`, {
                                    method: "POST",
                                    headers: {
                                        "Content-Type": "application/json",
                                        "X-CSRFToken": getCookie("csrftoken")
                                    },
                                    body: JSON.stringify(result.value)
                                }).then(res => res.json())
                                    .then(r => r.success ? location.reload() : Swal.fire("Erreur", r.error, "error"));
                            }
                        });
                    }
                });


                document.querySelector('.variation').style.display = 'flex';
            })
            .catch(err => console.error("Erreur lors de la récupération des variations :", err));
    }

    // Charger la variation sélectionnée au rechargement
    const savedId = localStorage.getItem('selectedVariationId');
    if (savedId) {
        const row = variationsList.querySelector(`.action.change[data-id="${savedId}"]`)?.closest('tr.variations-row');
        if (row) selectVariation(row);
    }

    if (variationsList) {
        variationsList.addEventListener('click', function (event) {
            const row = event.target.closest("tr.variations-row");
            if (!row) return;

            if (event.target.closest('.delete')) {
                const variationId = event.target.closest('.delete').dataset.id;
                Swal.fire({
                    title: 'Êtes-vous sûr(e) ?',
                    html: 'Cette action est irréversible.',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-la !',
                    cancelButtonText: 'Non, annulez !',
                    reverseButtons: true,
                    customClass: { confirmButton: 'custom-confirm', cancelButton: 'custom-cancel' }
                }).then((result) => {
                    if (result.isConfirmed) {
                        Swal.fire('Variation supprimée !', '', 'success').then(() => {
                            window.location.href = `/settings/catalog/variation/${variationId}/delete/`;
                        });
                    }
                });
                return;
            }

            if (event.target.closest('.change')) {
                const variationId = event.target.closest('.change').dataset.id;
                fetch(`/settings/catalog/variation/${variationId}/get/`)
                    .then(res => res.json())
                    .then(res => {
                        if (!res.success) return Swal.fire("Erreur", res.error || "Impossible de charger la variation", "error");
                        const variation = res.variation;

                        Swal.fire({
                            html: `
                                <div class="add-category">
                                    <fieldset>
                                        <legend>Modification d’une variation</legend>
                                        <div class="form-group">
                                            <label for="name">Nom variation</label>
                                            <input type="text" id="name" class="form-control" value="${variation.name || ''}">
                                        </div>
                                        <div class="form-group">
                                            <label for="display">Mode d’affichage des attributs</label>
                                            <select id="display" class="form-select">
                                                <option value="Liste déroulante" ${variation.display_mode === 'Liste déroulante' ? 'selected' : ''}>Liste déroulante</option>
                                                <option value="Bouton" ${variation.display_mode === 'Bouton' ? 'selected' : ''}>Bouton</option>
                                                <option value="Image" ${variation.display_mode === 'Image' ? 'selected' : ''}>Image</option>
                                                <option value="Couleur" ${variation.display_mode === 'Couleur' ? 'selected' : ''}>Couleur</option>
                                            </select>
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
                                display_mode: document.getElementById('display').value
                            })
                        }).then(result => {
                            if (result.isConfirmed) {
                                fetch(`/settings/catalog/variation/${variationId}/change/`, {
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

            // Sélection / désélection
            if (selectedRow === row) {
                selectedRow.classList.remove("row-selected");
                selectedRow = null;
                document.querySelector('.variation').style.display = 'none';
                localStorage.removeItem('selectedVariationId');
            } else {
                selectVariation(row);
            }
        });
    }

    const addVariation = document.getElementById('add-variation');
    if (addVariation) {
        addVariation.addEventListener("click", () => {
            Swal.fire({
                html: `
                    <div class="add-category">
                        <fieldset>
                            <legend>Création d’une nouvelle variation</legend>
                            <div class="form-group">
                                <label for="name">Nom variation </label>
                                <input type="text" id="name" class="form-control">
                            </div>
                            <div class="form-group">
                                <label for="display">Mode d’affichage des attributs</label>
                                <select id="display" class="form-select">
                                    <option value="Liste déroulante">Liste déroulante</option>
                                    <option value="Bouton">Bouton</option>
                                    <option value="Image">Image</option>
                                    <option value="Couleur">Couleur</option>
                                </select>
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
                    display_mode: document.getElementById('display').value
                })
            }).then(result => {
                if (result.isConfirmed) {
                    fetch("/settings/catalog/variation/add/", {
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
});
