$(document).ready(function () {
    // Initialisation de DataTable
    var table = $('#invoices-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ factures",
            infoEmpty: "Aucune facture trouvée",
            zeroRecords: "Aucune facture trouvée",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    let selectedRow = null;
    const searchInput = document.getElementById("search");

    function infoInvoice(row) {
        const boxView = document.getElementById("overview-box-view");

        if (selectedRow === row) {
            // Si on reclique sur la même ligne → on désélectionne
            selectedRow.classList.remove("row-selected");
            selectedRow = null;
            boxView.innerHTML = "";
            searchInput.style.width = "631px";
            document.querySelector(".overview-box-view").style.display = "none";
            return;
        }

        // Nouvelle sélection
        if (selectedRow) selectedRow.classList.remove("row-selected");
        row.classList.add("row-selected");
        selectedRow = row;

        searchInput.style.width = "430px";
        document.querySelector(".overview-box-view").style.display = "block";

        const invoiceId =
            row.querySelector(".action.change")?.getAttribute("data-id") ||
            row.querySelector(".action.delete")?.getAttribute("data-id");

        fetch(`/business/invoice/item/${invoiceId}/get/`)
            .then(res => res.json())
            .then(data => {
                boxView.innerHTML = "";
                document.querySelector(".overview-box-view").style.display = "flex";

                if (data.success && data.items) {
                    // 🧾 Articles de la facture
                    const items = data.items.map(item => `
                    <tr>
                        <td class="table-td">${item.reference || ""}</td>
                        <td class="table-td">${item.product || ""}</td>
                        <td class="table-td">${item.quantity || ""}</td>
                        <td class="table-td text-left">${item.amount || ""}</td>
                    </tr>
                `).join("");

                    // 💰 Échéances / abonnements
                    const installments = (data.installments || []).map(item => `
                    <tr>
                        <td class="table-td">
                            <input type="date" class="form-control" value="${item.installment_date || ""}" readonly>
                        </td>
                        <td class="table-td">
                            <input type="number" class="form-control" value="${item.installment_amount || ""}" step="0.01" readonly>
                        </td>
                        <td class="table-td">
                            <input type="text" class="form-control" value="${item.is_paid ? (item.cash_type || "") : "-"}" readonly>
                        </td>
                        <td class="table-td text-left">
                            ${item.is_paid ? "Payé" : ""}
                        </td>
                    </tr>
                `).join("");

                    // 🔘 Affichage des échéances si la facture n’est pas encore payée
                    let echeanceBox = "";
                    if (!data.is_paid && data.payment_type && ["Abonnement", "Échéance"].includes(data.payment_type)) {
                        echeanceBox = `
                        <div class="view-box">
                            <div class="title-invoice">Échéances de cette facture</div>
                            <div class="table-responsive">
                                <table class="table" id="attributs-list">
                                    <thead class="thead-light">
                                        <tr>
                                            <th class="table-th">Échéances</th>
                                            <th class="table-th">Montant</th>
                                            <th class="table-th">Méthode paiement</th>
                                            <th class="table-th text-end"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${installments}
                                    </tbody>
                                </table>
                            </div>
                            <div class="form-receipt">
                                <button type="button" class="btn-add" id="add-payment" 
                                    data-id="${data.invoice_id}" 
                                    data-payment="${data.payment_type}">
                                    Enregistrer un paiement
                                </button>
                            </div>
                        </div>
                    `;
                    }

                    // 🧩 Construction de la vue finale
                    boxView.innerHTML = `
                    <div class="view-box">
                        <div class="title-invoice">Articles de cette facture</div>
                        <div class="table-responsive">
                            <table class="table" id="attributs-list">
                                <thead class="thead-light">
                                    <tr>
                                        <th class="table-th">Ref. Interne</th>
                                        <th class="table-th">Désignation</th>
                                        <th class="table-th">Qtité</th>
                                        <th class="table-th text-end">Montant</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${items}
                                </tbody>
                            </table>
                        </div>
                        <div class="amount-total">
                            <span>Montant total</span>
                            <span>${data.total_amount}</span>
                        </div>
                        <div class="form-receipt">
                            <button type="button" class="btn-add" id="print" data-id="${data.invoice_id}">
                                Imprimer
                            </button>
                        </div>
                    </div>
                    ${echeanceBox}
                `;

                    // 🔘 Ajout listener du bouton de paiement si présent
                    const addPaymentBtn = document.getElementById("add-payment");
                    if (addPaymentBtn) {
                        addPaymentBtn.addEventListener("click", () => {
                            Swal.fire({
                                html: `
                                    <div class="add-category">
                                        <div class="payment-container">
                                            <div class="payment-cash cash" id="pay-cash"><span>ESPECE</span></div>
                                            <div class="payment-cash credit-card" id="pay-credit-card"><span>CARTE BANCAIRE</span></div>
                                            <div class="payment-cash cash-credit-card" id="pay-cash-credit-card"><span>ESPECE & CB</span></div>
                                            <div class="payment-cash other-payment"><span>AUTRE PAIEMENT</span></div>
                                        </div>
                                    </div>
                                `,
                                focusConfirm: false,
                                showCancelButton: false,
                                showConfirmButton: false,
                                reverseButtons: false,
                                customClass: {
                                    confirmButton: "custom-confirm",
                                    cancelButton: "custom-cancel",
                                    popup: "swal-small",
                                    actions: "swal-actions-right"
                                },
                                didOpen: () => {
                                    const payCashBtn = document.getElementById("pay-cash");
                                    const payCreditCardBtn = document.getElementById("pay-credit-card");
                                    const payCashCreditCardBtn = document.getElementById("pay-cash-credit-card");
                                    function addInstallment(cash_type) {
                                        Swal.fire({
                                            html: `
                                                <div class="add-category" id="add-category">
                                                    
                                                </div>
                                            `,
                                            focusConfirm: false,
                                            showCancelButton: true,
                                            showConfirmButton: true,
                                            confirmButtonText: "Enregistrer",
                                            cancelButtonText: "Annuler",
                                            reverseButtons: true,
                                            customClass: {
                                                confirmButton: 'custom-confirm',
                                                cancelButton: 'custom-cancel',
                                                popup: 'swal-small',
                                                actions: 'swal-actions-right'
                                            },
                                            didOpen: () => {
                                                const view = document.getElementById("add-category");
                                                view.innerHTML = '';
                                                if (cash_type === "Espèce") {
                                                    view.innerHTML = `
                                                        <div class="page-title">
                                                            <div class="title-page">Paiement</div>
                                                        </div>
                                                        <div class="form-group">
                                                            <label for="cash_amount">Montant en espèce</label>
                                                            <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required>
                                                        </div>
                                                    `;
                                                } else if (cash_type === "Carte bancaire") {
                                                    view.innerHTML = `
                                                        <div class="page-title">
                                                            <div class="title-page">Paiement</div>
                                                        </div>
                                                        <div class="form-group">
                                                            <label for="card_amount">Montant par carte bancaire</label>
                                                            <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required>
                                                        </div>
                                                    `;
                                                } else if (cash_type === "Espèce & CB") {
                                                    view.innerHTML = `
                                                        <div class="page-title">
                                                            <div class="title-page">Paiement</div>
                                                        </div>
                                                        <div class="form-group">
                                                            <label for="cash_amount">Montant en espèce</label>
                                                            <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required>
                                                        </div>
                                                        <div class="form-group">
                                                            <label for="card_amount">Montant par carte bancaire</label>
                                                            <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required>
                                                        </div>
                                                    `;
                                                }
                                            }
                                        }).then(result => {
                                            if (result.isConfirmed) {
                                                const cashAmountInput = document.getElementById("cash_amount");
                                                const cardAmountInput = document.getElementById("card_amount");

                                                // Valeurs sécurisées (converties en nombres ou 0)
                                                const cashAmount = parseFloat(cashAmountInput?.value.replace(",", ".") || "0");
                                                const cardAmount = parseFloat(cardAmountInput?.value.replace(",", ".") || "0");

                                                // Vérification de base avant d’envoyer la requête
                                                if (cash_type === "Espèce" && cashAmount <= 0) {
                                                    Swal.fire("Erreur", "Veuillez saisir un montant en espèce valide.", "error");
                                                    return;
                                                }
                                                if (cash_type === "Carte bancaire" && cardAmount <= 0) {
                                                    Swal.fire("Erreur", "Veuillez saisir un montant par carte valide.", "error");
                                                    return;
                                                }
                                                if (cash_type === "Espèce & CB" && (cashAmount <= 0 || cardAmount <= 0)) {
                                                    Swal.fire("Erreur", "Veuillez saisir les deux montants (espèce et carte).", "error");
                                                    return;
                                                }

                                                fetch(`/business/invoice/payment/${invoiceId}/add/`, {
                                                    method: "POST",
                                                    headers: {
                                                        "Content-Type": "application/json",
                                                        "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                    },
                                                    body: JSON.stringify({
                                                        cash_type: cash_type,
                                                        cash_amount: cashAmount,
                                                        card_amount: cardAmount
                                                    })
                                                })
                                                    .then(res => res.json())
                                                    .then(data => {
                                                        if (data.success) {
                                                            Swal.fire({
                                                                icon: "success",
                                                                title: "Paiement enregistré !",
                                                                text: "L'échéance a bien été mise à jour.",
                                                                confirmButtonText: "OK"
                                                            }).then(() => location.reload());
                                                        } else {
                                                            Swal.fire("Erreur", data.error || "Une erreur est survenue.", "error");
                                                        }
                                                    })
                                                    .catch(err => {
                                                        Swal.fire("Erreur", "Problème de communication avec le serveur.", "error");
                                                        console.error("Erreur serveur :", err);
                                                    });
                                            } else {
                                                console.log("Paiement annulé");
                                            }

                                        });
                                    }
                                    if (payCashBtn) {
                                        payCashBtn.addEventListener("click", () => {
                                            addInstallment("Espèce");
                                        });
                                    }
                                    if (payCreditCardBtn) {
                                        payCreditCardBtn.addEventListener("click", () => {
                                            addInstallment("Carte bancaire");
                                        });
                                    }
                                    if (payCashCreditCardBtn) {
                                        payCashCreditCardBtn.addEventListener("click", () => {
                                            addInstallment("Espèce & CB");
                                        });
                                    }
                                }
                            });
                        });
                    }
                } else {
                    boxView.innerHTML = "<p>Aucun article trouvé.</p>";
                }
            })
            .catch(err => console.error("Erreur lors du chargement des détails de la facture :", err));
    }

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

    // Recherche personnalisée
    $('#search').on('keyup', function () {
        table.search($(this).val()).draw();
    });


    $('#invoices-list tbody').on('click', 'tr', function (e) {
        // Si le clic vient d'un bouton d'action, on ne fait rien
        if ($(e.target).closest('.delete, .change').length > 0) {
            return;
        }
        infoInvoice(this);
    });

    // Suppression avec confirmation
    $('#invoices-list').on('click', '.delete', function (e) {
        e.preventDefault();
        const invoiceId = $(this).data('id');

        Swal.fire({
            title: 'Êtes-vous sûr(e) de vouloir supprimer cette facture ?',
            html: 'Cette action est irréversible !',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Oui, supprimer !',
            cancelButtonText: 'Non, annuler',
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
                    title: 'Facture supprimée !',
                    html: 'La facture a été supprimée avec succès.',
                    showConfirmButton: true,
                    confirmButtonText: 'OK',
                    customClass: {
                        confirmButton: 'custom-confirm'
                    }
                }).then(() => {
                    window.location.href = `/business/invoice/${invoiceId}/delete/`;
                });
            } else if (result.dismiss === Swal.DismissReason.cancel) {
                Swal.fire({
                    icon: 'error',
                    title: 'Suppression annulée',
                    html: 'Aucune modification n’a été apportée à la facture.',
                    showConfirmButton: true,
                    confirmButtonText: 'OK',
                    customClass: {
                        confirmButton: 'custom-confirm'
                    }
                });
            }
        });
    });
});
