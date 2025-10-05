$(document).ready(function () {
    var table = $('#suppliers-list').DataTable({
        paging: true,
        searching: true, // on désactive la recherche de base
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ Fournisseurs",
            infoEmpty: "Aucun fournisseurs trouvé",
            zeroRecords: "Aucun fournisseurs trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Liaison de ton champ de recherche
    $('#search').on('keyup', function () {
        $('#suppliers-list').DataTable().search($(this).val()).draw();
    });
});


document.addEventListener("DOMContentLoaded", function () {
    const suppliersList = document.querySelector('#suppliers-list');
    let selectedRow = null;
    const searchInput = document.getElementById("search");
    function infoSupplier(row) {
        if (selectedRow) selectedRow.classList.remove("row-selected");
        row.classList.add("row-selected");
        selectedRow = row;
        searchInput.style.width = "400px";
        const supplierId = row.querySelector(".action.change")?.getAttribute("data-id") ||
            row.querySelector(".action.delete")?.getAttribute("data-id");

        fetch(`/business/supplier/${supplierId}/get/`)
            .then(res => res.json())
            .then(data => {
                const boxView = document.getElementById('overview-box-view');
                boxView.innerHTML = '';
                document.querySelector('.overview-box-view').style.display = 'flex';

                if (data.success && data.supplier) {
                    const supplier = data.supplier;

                    boxView.innerHTML = `
                    <div class="view-box">
                        <div class="item-box">
                            <h1>RCS/SIRET</h1>
                            <p>${supplier.rcs_siret || "-"}</p>
                        </div>
                        <div class="item-box">
                            <h1>N° de TVA intercom.</h1>
                            <p>${supplier.vat_number || "-"}</p>
                        </div>
                        <div class="item-box">
                            <h1>Site web</h1>
                            <p>${supplier.website || "-"}</p>
                        </div>
                        <div class="item-box">
                            <h1>RIB /IBAN</h1>
                            <p>${supplier.rib_iban || "-"}</p>
                        </div>
                    </div>

                    <div class="view-box">
                        <div class="item-box">
                            <h1>Adresses</h1>
                            ${supplier.addresses.map(addr => `
                                <div class="item-list">
                                    <span>${addr.address_type || "Adresse"}</span>
                                    <ul>
                                        <li>${addr.address || ""}</li>
                                        ${addr.address_complement ? `<li>${addr.address_complement}</li>` : ""}
                                        <li>${addr.postal_code || ""} ${addr.city || ""}</li>
                                    </ul>
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="view-box">
                        <div class="item-box">
                            <h1>Note interne</h1>
                            <span>${supplier.internal_client_note || "Aucune note interne"}</span>
                        </div>
                    </div>
                    `;
                } else {
                    boxView.innerHTML = "<p>Aucun fournisseur trouvé.</p>";
                }
            })
            .catch(err => console.error("Erreur lors de la récupération du fournisseur :", err));
    }

    if (suppliersList) {
        suppliersList.addEventListener('click', function (event) {
            const row = event.target.closest("tr.suppliers-row");
            if (!row) return;

            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const supplierId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer ce fournisseur ?',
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
                            title: 'Fournisseur supprimé !',
                            html: 'Le fournisseur a été supprimé avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm'
                            }
                        }).then(() => {
                            window.location.href = `/business/supplier/${supplierId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Suppression annulée',
                            html: 'Aucune modification n\'a été apportée au fournisseur.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm'
                            }
                        });
                    }
                });
                return; // éviter d'appeler infoSupplier sur un clic delete
            }

            if (selectedRow === row) {
                selectedRow.classList.remove("row-selected");
                selectedRow = null;

                // Remettre l'affichage à l'état initial
                const boxView = document.getElementById('overview-box-view');
                boxView.innerHTML = '';
                searchInput.style.width = "631px";
                document.querySelector('.overview-box-view').style.display = 'none';
            } else {
                infoSupplier(row);
            }
        });
    }
});


