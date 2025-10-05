$(document).ready(function () {
    var table = $('#invoices-list').DataTable({
        paging: true,
        searching: true, // on désactive la recherche de base
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ factures fournisseurs",
            infoEmpty: "Aucun factures fournisseurs trouvé",
            zeroRecords: "Aucun factures fournisseurs trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Liaison de ton champ de recherche
    $('#search').on('keyup', function () {
        $('#invoices-list').DataTable().search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const invoicesList = document.querySelector('#invoices-list');
    let selectedRow = null;
    const searchInput = document.getElementById("search");
    function infoSupplierInvoiceItem(row) {
        if (selectedRow) selectedRow.classList.remove("row-selected");
        row.classList.add("row-selected");
        selectedRow = row;
        searchInput.style.width = "400px";
        const invoiceId = row.querySelector(".action.change")?.getAttribute("data-id") ||
            row.querySelector(".action.delete")?.getAttribute("data-id");

        fetch(`/business/supplierinvoice/article/${invoiceId}/get/`)
            .then(res => res.json())
            .then(data => {
                const boxView = document.getElementById('overview-box-view');
                boxView.innerHTML = '';
                document.querySelector('.overview-box-view').style.display = 'flex';

                if (data.success && data.items) {
                    const items = data.items;
                    let tbody = "";
                    items.forEach(item => {
                        tbody += `
                            <tr>
                                <td class="table-td">${item.attribute || ''}</td>
                                <td class="table-td">${item.product || ''}</td>
                                <td class="table-td">${item.quantity || ''}</td>
                                <td class="table-td text-end">${item.purchase_price || ''}</td>
                            </tr>
                        `;
                    });
                    boxView.innerHTML = `
                        <div class="view-box">
                            <div class="title-invoice">Articles de cette facture</div>
                            <div class="table-responsive">
                                <table class="table" id="attributs-list">
                                    <thead class="thead-light">
                                        <tr>
                                            <th class="table-th">Nom Attribut</th>
                                            <th class="table-th">Designations</th>
                                            <th class="table-th">Qtité</th>
                                            <th class="table-th text-end">Montant</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tbody}
                                    </tbody>
                                </table>
                            </div>
                            <div class="amount-total">
                                <span>Total HT</span>
                                <span>${data.amount}</span>
                            </div>
                            ${!data.is_received ? `
                                <div class="form-receipt">
                                    <button type="button" class="btn-add" id="receipt" data-id="${data.invoice_id}">Reçu</button> 
                                </div>
                            ` : ``}
                        </div>
                    `;
                    if ($.fn.DataTable.isDataTable('#attributs-list')) {
                        $('#attributs-list').DataTable().destroy();
                    }
                    const receipt = document.getElementById("receipt");
                    if (receipt) {
                        receipt.addEventListener("click", function (e) {
                            e.preventDefault();
                            const invoiceId = receipt.getAttribute('data-id');
                            fetch(`/business/supplierinvoice/is_received/${invoiceId}/get/`)
                                .then(res => res.json())
                                .then(r => {
                                    if (r.success) {
                                        Swal.fire({
                                            title: "Succès",
                                            text: r.message || "La facture fournisseur a été reçue.",
                                            icon: "success",
                                            confirmButtonText: "OK",
                                            customClass: {
                                                confirmButton: "custom-confirm"
                                            }
                                        }).then((result) => {
                                            if (result.isConfirmed) {
                                                location.reload(); // recharge la page
                                            }
                                        });

                                    } else {
                                        Swal.fire({
                                            title: "Erreur",
                                            text: r.error || "Un problème est survenu",
                                            icon: "error",
                                            confirmButtonText: "OK",
                                            customClass: {
                                                confirmButton: "custom-confirm"
                                            }
                                        });
                                    }
                                })
                                .catch(() => {
                                    Swal.fire({
                                        title: "Erreur",
                                        text: "Impossible de contacter le serveur",
                                        icon: "error",
                                        confirmButtonText: "OK",
                                        customClass: {
                                            confirmButton: "custom-confirm"
                                        }
                                    });
                                });
                        });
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
                } else {
                    boxView.innerHTML = "<p>Aucun article trouvé.</p>";
                }
            })
            .catch(err => console.error("Erreur lors de la récupération du article :", err));
    }
    if (invoicesList) {
        invoicesList.addEventListener('click', function (event) {
            const row = event.target.closest("tr.invoices-row");
            if (!row) return;

            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const invoiceId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer cette facture fournisseur ?',
                    html: 'Cette action est irréversible !',
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-la !',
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
                            title: 'Facture fournisseur supprimée !',
                            html: 'La facture fournisseur a été supprimée avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm'
                            }
                        }).then(() => {
                            window.location.href = `/business/supplierinvoice/${invoiceId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Suppression annulée',
                            html: 'Aucune modification n\'a été apportée à la facture fournisseur.',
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
                infoSupplierInvoiceItem(row);
            }
        });
    }

    const showVariation = document.querySelectorAll('.show-variation');
    showVariation.forEach(link => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            const invoiceId = link.getAttribute('data-id');
            fetch(`/business/supplierinvoice/item/${invoiceId}/get/`)
                .then(res => res.json())
                .then(r => r.success ? show(r.attributes, r.variation) : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
        });
    });
    function show(attributes, invoice_number) {
        let tbody = "";
        attributes.forEach(attribute => {
            tbody += `
                <tr>
                    <td class="table-td">${attribute.product}</td>
                    <td class="table-td">${attribute.attribute || ''}</td>
                    <td class="table-td">${attribute.purchase_price || ''}</td>
                    <td class="table-td">${attribute.selling_price || ''}</td>
                    <td class="table-td">${attribute.quantity || ''}</td>
                    <td class="table-td text-end">${attribute.vat || ''}</td>
                </tr>
            `;
        });

        Swal.fire({
            html: `
                <div class="show-variation">
                    <div class="title-show">Articles de cette facture fournisseur</div>
                    <div class="title-variation">N° Facture : <span>${invoice_number}</span></div>
                    <div class="table-responsive">
                        <table class="table" id="attributs-list">
                            <thead class="thead-light">
                                <tr>
                                    <th class="table-th">Nom du produit</th>
                                    <th class="table-th">Nom Attribut</th>
                                    <th class="table-th">Prix d’achat</th>
                                    <th class="table-th">Prix de vente</th>
                                    <th class="table-th">Quantité</th>
                                    <th class="table-th text-end">Taxe/TVA</th>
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


