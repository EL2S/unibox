$(document).ready(function () {
    // Initialisation DataTable principale (produits)
    var table = $('#services-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ services",
            infoEmpty: "Aucun service trouvé",
            zeroRecords: "Aucun service trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Recherche externe
    $('#search').on('keyup', function () {
        table.search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const servicesList = document.querySelector('#services-list');

    // 🔹 Suppression produit
    if (servicesList) {
        servicesList.addEventListener('click', function (event) {
            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const serviceId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer ce service ?',
                    html: 'Vous ne pourrez pas revenir en arrière !',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-le !',
                    cancelButtonText: 'Non, annulez !',
                    reverseButtons: true,
                    customClass: {
                        confirmButton: 'custom-confirm',
                        cancelButton: 'custom-cancel',
                        title: 'my-title-class',
                        htmlContainer: 'my-html-class'
                    }
                }).then((result) => {
                    if (result.isConfirmed) {
                        Swal.fire({
                            icon: 'success',
                            title: 'Service supprimé !',
                            html: 'Le service a été supprimé avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: { confirmButton: 'custom-confirm' }
                        }).then(() => {
                            window.location.href = `/business/service/${serviceId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Suppression annulée',
                            html: 'Aucune modification n\'a été apportée au service.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: { confirmButton: 'custom-confirm' }
                        });
                    }
                });
            }
        });
    }
    const showVariation = document.querySelectorAll('.show-variation');
    showVariation.forEach(link => {
        link.addEventListener("click", () => {
            const productId = link.getAttribute('data-id');
            fetch(`/business/service/attribut/${productId}/get/`)
                .then(res => res.json())
                .then(r => r.success ? show(r.attributes, r.variation) : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
        });
    });

    function show(attributes, variation) {
        let tbody = "";
        attributes.forEach(attribute => {
            tbody += `
                <tr>
                    <td class="table-td">${attribute.attribute}</td>
                    <td class="table-td">${attribute.purchase_price || ''}</td>
                    <td class="table-td">${attribute.selling_price || ''}</td>
                    <td class="table-td">${attribute.vat || ''}%</td>
                    <td class="table-td text-end">
                        <a href="${attribute.url || 'javascript:void(0)'}" target="_blank">
                            ${attribute.url || '-'}
                        </a>
                    </td>
                </tr>
            `;
        });

        Swal.fire({
            html: `
                <div class="show-variation">
                    <div class="title-show">Variations et attributs de ce service</div>
                    <div class="title-variation">Nom Variation : <span>${variation}</span></div>
                    <div class="table-responsive">
                        <table class="table" id="attributs-list">
                            <thead class="thead-light">
                                <tr>
                                    <th class="table-th">Nom Attribut</th>
                                    <th class="table-th">Prix d’achat</th>
                                    <th class="table-th">Prix de vente</th>
                                    <th class="table-th">Taxe/TVA</th>
                                    <th class="table-th text-end">Lien vers le produit</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tbody}
                            </tbody>
                        </table>
                    </div>
                </div>
            `,
            focusConfirm: false,
            showCancelButton: false,
            confirmButtonText: "Fermer",
            reverseButtons: true,
            customClass: {
                confirmButton: 'custom-confirm',
                actions: 'swal-actions-right'
            },
            didOpen: () => {
                // ⚡ Correction : détruire si déjà initialisé
                if ($.fn.DataTable.isDataTable('#attributs-list')) {
                    $('#attributs-list').DataTable().destroy();
                }

                let table = $('#attributs-list').DataTable({
                    paging: true,
                    searching: true,
                    ordering: false,
                    info: true,
                    pageLength: 11,
                    lengthChange: false,
                    language: {
                        info: "Affichage de _START_ à _END_ sur _TOTAL_ variations et attributs de ce produit",
                        infoEmpty: "Aucun attribut trouvé",
                        zeroRecords: "Aucun attribut trouvé",
                        paginate: {
                            previous: "Précédent",
                            next: "Suivant"
                        }
                    }
                });

                // Recherche externe si champ #search existe
                $('#search').on('keyup', function () {
                    table.search($(this).val()).draw();
                });
            }
        });
    }
});
