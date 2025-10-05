$(document).ready(function () {
    // Initialisation DataTable
    var table = $('#quotes-list').DataTable({
        paging: true,
        searching: true,
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ devis",
            infoEmpty: "Aucun devis trouvé",
            zeroRecords: "Aucun devis trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    let selectedRow = null;
    const searchInput = document.getElementById("search");

    // Fonction d'affichage des infos d’un devis
    function infoQuote(row) {
        if (selectedRow === row) {
            // Si on reclique sur la même ligne → on désélectionne
            selectedRow.classList.remove("row-selected");
            selectedRow = null;

            // Réinitialiser la vue
            const boxView = document.getElementById('overview-box-view');
            boxView.innerHTML = '';
            searchInput.style.width = "631px";
            document.querySelector('.overview-box-view').style.display = 'none';
        } else {
            // Nouvelle sélection
            if (selectedRow) selectedRow.classList.remove("row-selected");
            row.classList.add("row-selected");
            selectedRow = row;

            searchInput.style.width = "450px";
            document.querySelector('.overview-box-view').style.display = 'block';

            const quoteId = row.querySelector(".action.change")?.getAttribute("data-id") ||
                row.querySelector(".action.delete")?.getAttribute("data-id");

            fetch(`/business/quote/item/${quoteId}/get/`)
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
                                <td class="table-td">${item.reference || ''}</td>
                                <td class="table-td">${item.product || ''}</td>
                                <td class="table-td text-end">${item.quantity || ''}</td>
                            </tr>
                        `;
                        });
                        boxView.innerHTML = `
                        <div class="view-box">
                            <div class="title-invoice">Liste des article de ce devis</div>
                            <div class="table-responsive">
                                <table class="table" id="attributs-list">
                                    <thead class="thead-light">
                                        <tr>
                                            <th class="table-th">Ref. Interne</th>
                                            <th class="table-th">Désignation</th>
                                            <th class="table-th text-end">Qtité</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${tbody}
                                    </tbody>
                                </table>
                            </div>
                            <div class="form-receipt">
                                <button type="button" class="btn-add" id="transform-quote-to-invoice" data-id="${data.quote_id}">Transformer ce devis en facture</button> 
                            </div>
                        </div>
                    `;
                        if ($.fn.DataTable.isDataTable('#attributs-list')) {
                            $('#attributs-list').DataTable().destroy();
                        }
                        const transformQuoteBtn = document.getElementById("transform-quote-to-invoice");
                        if (transformQuoteBtn) {
                            transformQuoteBtn.addEventListener("click", function (e) {
                                e.preventDefault();
                                const quoteId = transformQuoteBtn.getAttribute('data-id');

                                fetch(`/business/quote/total/amount/items/${quoteId}/get/`)
                                    .then(res => res.json())
                                    .then(data => {
                                        if (data.success) {
                                            const totalAmount = data.total;

                                            // Premier Swal : choix paiement
                                            Swal.fire({
                                                html: `
                                                <div class="add-category">
                                                    <div class="page-title">
                                                        <div class="title-page">Paiement</div>
                                                    </div>
                                                    <div class="payment-container">
                                                        <div class="payment-item" id="payment-cash-btn">
                                                            <i class="fa-solid fa-money-bill"></i>
                                                            <span>Paiement Comptant</span>
                                                        </div>
                                                        <div class="payment-item" id="payment-installment-btn">
                                                            <i class="fa-solid fa-retweet"></i>
                                                            <span>Paiement en plusieurs fois</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            `,
                                                focusConfirm: false,
                                                showCancelButton: false,
                                                showConfirmButton: false,
                                                reverseButtons: false,
                                                customClass: {
                                                    popup: 'swal-small',
                                                    actions: 'swal-actions-right'
                                                },
                                                didOpen: () => {
                                                    const payCashBtn = document.getElementById("payment-cash-btn");
                                                    const payInstallmentBtn = document.getElementById("payment-installment-btn");

                                                    if (payCashBtn) {
                                                        payCashBtn.addEventListener("click", () => openCashPaymentSwal(totalAmount));
                                                    }
                                                    if (payInstallmentBtn) {
                                                        payInstallmentBtn.addEventListener("click", () => openInstallmentPaymentSwal(totalAmount));
                                                    }
                                                }
                                            });

                                            // Fonction pour Paiement Comptant
                                            function openCashPaymentSwal(totalAmount) {
                                                Swal.fire({
                                                    html: `
                                                    <div class="add-category">
                                                        <div class="page-title">
                                                            <div class="title-page">Paiement comptant</div>
                                                        </div>
                                                        <div class="payment-container">
                                                            <div class="title-payment">${totalAmount}€</div>
                                                            <div class="payment-cash cash" id="pay-cash">
                                                                <span>ESPECE</span>
                                                            </div>
                                                            <div class="payment-cash credit-card" id="pay-credit-card">
                                                                <span>CARTE BANCAIRE</span>
                                                            </div> 
                                                            <div class="payment-cash cash-credit-card" id="pay-cash-credit-card">
                                                                <span>ESPECE & CB</span>
                                                            </div>
                                                            <div class="payment-cash other-payment">
                                                                <span>AUTRE PAYEMENT</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                `,
                                                    focusConfirm: false,
                                                    showCancelButton: false,
                                                    showConfirmButton: false,
                                                    reverseButtons: false,
                                                    customClass: {
                                                        popup: 'swal-small',
                                                        actions: 'swal-actions-right'
                                                    },
                                                    didOpen: () => setupCashPaymentHandlers(totalAmount)
                                                });
                                            }

                                            function setupCashPaymentHandlers(totalAmount) {
                                                const payCash = document.getElementById("pay-cash");
                                                const payCard = document.getElementById("pay-credit-card");
                                                const payCashCard = document.getElementById("pay-cash-credit-card");

                                                function openConfirmSwal(cash_type, payment_type) {
                                                    Swal.fire({
                                                        html: `
                                                        <div class="add-category">
                                                            <div class="page-title">
                                                                <div class="title-page">Paiement comptant</div>
                                                            </div>
                                                            <div class="payment-container">
                                                                <div class="title-payment">${totalAmount}€</div>
                                                            </div>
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
                                                        }
                                                    }).then(result => {
                                                        if (result.isConfirmed) {
                                                            fetch(`/business/quote/open-confirm-swal/${quoteId}/`, {
                                                                method: "POST",
                                                                headers: {
                                                                    "Content-Type": "application/json",
                                                                    "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                                },
                                                                body: JSON.stringify({
                                                                    amount: totalAmount,
                                                                    payment_type: payment_type,
                                                                    cash_type: cash_type
                                                                })
                                                            })
                                                                .then(res => res.json())
                                                                .then(data => {
                                                                    if (data.success) {
                                                                        Swal.fire("Succès", `Facture ${data.invoice_number} enregistrée !`, "success")
                                                                            .then((result) => {
                                                                                if (result.isConfirmed) {
                                                                                    location.reload(); // ✅ recharge la page
                                                                                }
                                                                            });

                                                                    } else {
                                                                        Swal.fire("Erreur", data.error, "error");
                                                                    }
                                                                })
                                                                .catch(err => {
                                                                    Swal.fire("Erreur", "Problème serveur.", "error");
                                                                });
                                                        } else {
                                                            console.log("Paiement annulé");
                                                        }
                                                    });
                                                }

                                                function openCashCardSwal(cash_type, payment_type) {
                                                    Swal.fire({
                                                        html: `
                                                        <div class="add-category">
                                                            <div class="page-title">
                                                                <div class="title-page">Paiement comptant</div>
                                                            </div>
                                                            <div class="payment-container">
                                                                <div class="title-payment">${totalAmount}€</div>
                                                            </div>
                                                            <div class="form-group">
                                                                <label for="cash_amount">Montant en espèce</label>
                                                                <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required>
                                                            </div>
                                                            <div class="form-group">
                                                                <label for="card_amount">Montant par carte bancaire</label>
                                                                <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required>
                                                            </div>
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
                                                        }
                                                    }).then(result => {
                                                        if (result.isConfirmed) {
                                                            const cashAmount = document.getElementById("cash_amount").value;
                                                            const cardAmount = document.getElementById("card_amount").value;
                                                            fetch(`/business/quote/open-cash-card-swal/${quoteId}/`, {
                                                                method: "POST",
                                                                headers: {
                                                                    "Content-Type": "application/json",
                                                                    "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                                },
                                                                body: JSON.stringify({
                                                                    amount: totalAmount,
                                                                    payment_type: payment_type,
                                                                    cash_type: cash_type,
                                                                    cash_amount: cashAmount,
                                                                    card_amount: cardAmount
                                                                })
                                                            })
                                                                .then(res => res.json())
                                                                .then(data => {
                                                                    if (data.success) {
                                                                        Swal.fire("Succès", `Facture ${data.invoice_number} enregistrée !`, "success")
                                                                            .then((result) => {
                                                                                if (result.isConfirmed) {
                                                                                    location.reload(); // ✅ recharge la page
                                                                                }
                                                                            });

                                                                    } else {
                                                                        Swal.fire("Erreur", data.error, "error");
                                                                    }
                                                                })
                                                                .catch(err => {
                                                                    Swal.fire("Erreur", "Problème serveur.", "error");
                                                                });
                                                        } else {
                                                            console.log("Paiement annulé");
                                                        }
                                                    });
                                                }

                                                if (payCash) payCash.addEventListener("click", function () { openConfirmSwal("Espèce", "Paiement comptant"); });
                                                if (payCard) payCard.addEventListener("click", function () { openConfirmSwal("Carte bancaire", "Paiement comptant"); });
                                                if (payCashCard) payCashCard.addEventListener("click", function () { openCashCardSwal("Espèce & CB", "Paiement comptant"); });
                                            }

                                            // Fonction pour Paiement en plusieurs fois
                                            function openInstallmentPaymentSwal(totalAmount) {
                                                let calculationMethod = "Forfaitaire";
                                                Swal.fire({
                                                    html: `
                                                        <div class="add-category">
                                                            <div class="payment-installment">
                                                                <div class="payment-container payment-border">
                                                                    <div class="page-title">
                                                                        <div class="title-page">Paiement en plusieurs fois</div>
                                                                    </div>
                                                                    <div class="title-payment">${totalAmount}€</div>
                                                                    <div class="form-group mt-2">
                                                                        <label class="square-radio">
                                                                            <input type="radio" name="payment_type" value="Abonnement" checked>
                                                                            <span>Echéances fixes</span>
                                                                        </label>

                                                                        <label class="square-radio">
                                                                            <input type="radio" name="payment_type" value="Échéance">
                                                                            <span>Echéances aléatoires</span>
                                                                        </label>
                                                                    </div>

                                                                    <!-- Container dynamique -->
                                                                    <div id="installment-container"></div>
                                                                </div>

                                                                <div class="payment-container payment-margin">
                                                                    <div class="page-title">
                                                                        <div class="title-page">Montant à payer aujourd’hui</div>
                                                                    </div>
                                                                    <input type="number" step="0.01" min="0" id="amount-today" name="amount_today" class="amount-today">
                                                                    <div class="number-of-installment mt-2">Paiement par :</div>
                                                                    <div class="payment-cash cash" id="pay-cash">
                                                                        <span>ESPECE</span>
                                                                    </div>
                                                                    <div class="payment-cash credit-card" id="pay-credit-card">
                                                                        <span>CARTE BANCAIRE</span>
                                                                    </div> 
                                                                    <div class="payment-cash cash-credit-card" id="pay-cash-credit-card">
                                                                        <span>ESPECE & CB</span>
                                                                    </div>
                                                                    <div class="payment-cash other-payment">
                                                                        <span>AUTRE PAYEMENT</span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    `,
                                                    focusConfirm: false,
                                                    showCancelButton: false,
                                                    showConfirmButton: false,
                                                    reverseButtons: false,
                                                    customClass: { popup: 'swal-large', actions: 'swal-actions-right' },
                                                    didOpen: () => {
                                                        const installmentContainer = document.getElementById("installment-container");

                                                        function Subscription() {
                                                            installmentContainer.innerHTML = `
                                                                <div class="number-of-installment mt-2">Nombre d’échéances</div>
                                                                <div class="form-group form-number-of-installment">
                                                                    <input type="number" name="number_of_installment" id="number_of_installment" class="form-control" step="1" min="1" value="2">
                                                                </div>
                                                                <div class="table-responsive">
                                                                    <table class="payment-table">
                                                                        <thead>
                                                                            <tr>
                                                                                <th>Dates d’échéances</th>
                                                                                <th>Methodes de calculs</th>
                                                                                <th>Montants</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody id="installment-body"></tbody>
                                                                    </table>
                                                                </div>
                                                            `;

                                                            const numberInput = document.getElementById("number_of_installment");
                                                            const installmentBody = document.getElementById("installment-body");

                                                            function updateAllMethods(selectedValue) {
                                                                const selects = installmentBody.querySelectorAll(".calculation-method");
                                                                const amounts = installmentBody.querySelectorAll(".installment-amount");
                                                                const num = parseInt(numberInput.value) || 2;

                                                                selects.forEach((sel, i) => {
                                                                    sel.value = selectedValue;
                                                                    const amount = (totalAmount / num).toFixed(2);
                                                                    const percent = (100 / num).toFixed(2);

                                                                    if (selectedValue === "Forfaitaire") {
                                                                        amounts[i].value = `${amount}€ (${percent}%)`;
                                                                        calculationMethod = "Forfaitaire";
                                                                    } else {
                                                                        amounts[i].value = `${percent}% (${amount}€)`;
                                                                        calculationMethod = "Pourcentage";
                                                                    }
                                                                });
                                                            }

                                                            function generateInstallments() {
                                                                const num = parseInt(numberInput.value) || 2;
                                                                installmentBody.innerHTML = "";

                                                                for (let i = 0; i < num; i++) {
                                                                    const date = new Date();
                                                                    date.setDate(date.getDate() + i * 30);

                                                                    const installmentDate = date.toISOString().split("T")[0];
                                                                    const amount = (totalAmount / num).toFixed(2);
                                                                    const percent = (100 / num).toFixed(2);

                                                                    const displayAmount = `${amount}€ (${percent}%)`;

                                                                    const tr = document.createElement("tr");
                                                                    tr.innerHTML = `
                                                                        <td><input type="date" name="installment_date[]" class="form-control" value="${installmentDate}" readonly></td>
                                                                        <td>
                                                                            <select name="calculation_method[]" class="form-select calculation-method">
                                                                                <option value="Forfaitaire" selected>Forfaitaire</option>
                                                                                <option value="Pourcentage">Pourcentage</option>
                                                                            </select>
                                                                        </td>
                                                                        <td><input type="text" name="installment_amount[]" class="form-control installment-amount" value="${displayAmount}" readonly></td>
                                                                    `;
                                                                    installmentBody.appendChild(tr);
                                                                }

                                                                // ajouter les écouteurs sur TOUS les selects
                                                                installmentBody.querySelectorAll(".calculation-method").forEach(select => {
                                                                    select.addEventListener("change", function () {
                                                                        updateAllMethods(this.value);
                                                                    });
                                                                });
                                                                const paymentType = document.querySelector('input[name="payment_type"]:checked').value;
                                                                document.getElementById("pay-cash-credit-card").setAttribute("data-payment", paymentType);
                                                                document.getElementById("pay-cash-credit-card").setAttribute("data-number", num);
                                                                document.getElementById("pay-credit-card").setAttribute("data-number", num);
                                                                document.getElementById("pay-cash").setAttribute("data-number", num);
                                                            }

                                                            generateInstallments();
                                                            numberInput.addEventListener("input", generateInstallments);
                                                            document.querySelectorAll('input[name="payment_type"]').forEach(radio => {
                                                                radio.addEventListener('change', () => {
                                                                    generateInstallments();
                                                                });
                                                            });

                                                        }


                                                        function Due() {
                                                            const today = new Date().toISOString().split("T")[0];
                                                            installmentContainer.innerHTML = `
                                                            <div class="number-of-installment mt-2">Nombre d’échéances</div>
                                                            <input type="date" name="installment_date" class="form-control" value="${today}" readonly>
                                                            <div class="number-of-installment mt-2">Reste à payer</div>
                                                            <input type="number" step="0.01" min="0" name="remaining_amount" id="remaining_amount" class="form-control" value="${totalAmount}">
                                                        `;
                                                        }

                                                        Subscription();
                                                        const amountToday = document.getElementById("amount-today");
                                                        document.querySelectorAll("input[name='payment_type']").forEach(radio => {
                                                            radio.addEventListener("change", function () {
                                                                if (this.value === "Échéance") {
                                                                    Due();
                                                                    if (amountToday && remaining_amount) {
                                                                        remaining_amount.value = parseFloat(totalAmount) - parseFloat(amountToday.value);
                                                                    }
                                                                } else {
                                                                    Subscription();
                                                                }
                                                            });
                                                        });
                                                        amountToday.addEventListener("input", function () {
                                                            const remaining_amount = document.getElementById("remaining_amount");
                                                            if (remaining_amount) {
                                                                remaining_amount.value = parseFloat(totalAmount) - parseFloat(this.value);
                                                            }
                                                        });

                                                        document.getElementById("pay-cash").addEventListener("click", () => {
                                                            const paymentType = document.querySelector('input[name="payment_type"]:checked').value;
                                                            const cash_type = "Espèce";
                                                            const amount_today = document.getElementById("amount-today").value;
                                                            const element = document.getElementById("pay-cash");
                                                            const number_of_installment = element?.dataset.number || "";
                                                            fetch(`/business/quote/open-installment-payment-swal/${quoteId}/`, {
                                                                method: "POST",
                                                                headers: {
                                                                    "Content-Type": "application/json",
                                                                    "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                                },
                                                                body: JSON.stringify({
                                                                    amount: totalAmount,
                                                                    payment_type: paymentType,
                                                                    amount_today: amount_today,
                                                                    cash_type: cash_type,
                                                                    calculation_method: calculationMethod,
                                                                    number_of_installment: number_of_installment
                                                                })
                                                            })
                                                                .then(res => res.json())
                                                                .then(data => {
                                                                    if (data.success) {
                                                                        Swal.fire("Succès", `Facture ${data.invoice_number} enregistrée !`, "success")
                                                                            .then((result) => {
                                                                                if (result.isConfirmed) {
                                                                                    location.reload(); // ✅ recharge la page
                                                                                }
                                                                            });

                                                                    } else {
                                                                        Swal.fire("Erreur", data.error, "error");
                                                                    }
                                                                })
                                                                .catch(err => {
                                                                    Swal.fire("Erreur", "Problème serveur.", "error");
                                                                });
                                                        });

                                                        document.getElementById("pay-credit-card").addEventListener("click", () => {
                                                            const paymentType = document.querySelector('input[name="payment_type"]:checked').value;
                                                            const cash_type = "Carte bancaire";
                                                            const amount_today = document.getElementById("amount-today").value;
                                                            const element = document.getElementById("pay-credit-card");
                                                            const number_of_installment = element?.dataset.number || "";
                                                            fetch(`/business/quote/open-installment-payment-swal/${quoteId}/`, {
                                                                method: "POST",
                                                                headers: {
                                                                    "Content-Type": "application/json",
                                                                    "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                                },
                                                                body: JSON.stringify({
                                                                    amount: totalAmount,
                                                                    payment_type: paymentType,
                                                                    amount_today: amount_today,
                                                                    cash_type: cash_type,
                                                                    calculation_method: calculationMethod,
                                                                    number_of_installment: number_of_installment
                                                                })
                                                            })
                                                                .then(res => res.json())
                                                                .then(data => {
                                                                    if (data.success) {
                                                                        Swal.fire("Succès", `Facture ${data.invoice_number} enregistrée !`, "success")
                                                                            .then((result) => {
                                                                                if (result.isConfirmed) {
                                                                                    location.reload(); // ✅ recharge la page
                                                                                }
                                                                            });

                                                                    } else {
                                                                        Swal.fire("Erreur", data.error, "error");
                                                                    }
                                                                })
                                                                .catch(err => {
                                                                    Swal.fire("Erreur", "Problème serveur.", "error");
                                                                });
                                                        });

                                                        document.getElementById("pay-cash-credit-card").addEventListener("click", () => {
                                                            const element = document.getElementById("pay-cash-credit-card");
                                                            const number_of_installment = element?.dataset.number || "";
                                                            const paymentType = element?.dataset.payment || "";
                                                            Swal.fire({
                                                                html: `
                                                                <div class="add-category">
                                                                    <div class="page-title">
                                                                        <div class="title-page">Paiement en plusieurs fois</div>
                                                                    </div>
                                                                    <div class="form-group">
                                                                        <label for="cash_amount">Montant en espèce</label>
                                                                        <input type="number" name="cash_amount" id="cash_amount" class="form-control" step="0.01" min="0" required>
                                                                    </div>
                                                                    <div class="form-group">
                                                                        <label for="card_amount">Montant par carte bancaire</label>
                                                                        <input type="number" name="card_amount" id="card_amount" class="form-control" step="0.01" min="0" required>
                                                                    </div>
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
                                                                }
                                                            }).then(result => {
                                                                if (result.isConfirmed) {
                                                                    const cash_type = "Espèce & CB";
                                                                    const cashAmount = document.getElementById("cash_amount").value;
                                                                    const cardAmount = document.getElementById("card_amount").value;
                                                                    fetch(`/business/quote/open-installment-payment-swal/${quoteId}/`, {
                                                                        method: "POST",
                                                                        headers: {
                                                                            "Content-Type": "application/json",
                                                                            "X-CSRFToken": getCookie("csrftoken") // si CSRF activé
                                                                        },
                                                                        body: JSON.stringify({
                                                                            amount: totalAmount,
                                                                            payment_type: paymentType,
                                                                            cash_amount: cashAmount,
                                                                            card_amount: cardAmount,
                                                                            cash_type: cash_type,
                                                                            calculation_method: calculationMethod,
                                                                            number_of_installment: number_of_installment
                                                                        })
                                                                    })
                                                                        .then(res => res.json())
                                                                        .then(data => {
                                                                            if (data.success) {
                                                                                Swal.fire("Succès", `Facture ${data.invoice_number} enregistrée !`, "success")
                                                                                    .then((result) => {
                                                                                        if (result.isConfirmed) {
                                                                                            location.reload(); // ✅ recharge la page
                                                                                        }
                                                                                    });

                                                                            } else {
                                                                                Swal.fire("Erreur", data.error, "error");
                                                                            }
                                                                        })
                                                                        .catch(err => {
                                                                            Swal.fire("Erreur", "Problème serveur.", "error");
                                                                        });
                                                                } else {
                                                                    console.log("Paiement annulé");
                                                                }
                                                            });
                                                            
                                                        });
                                                    }
                                                });

                                            }

                                        } else {
                                            console.error(data.error);
                                        }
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
                .catch(err => console.error("Erreur lors de la récupération du devis :", err));
        }
    }

    // Recherche personnalisée
    $('#search').on('keyup', function () {
        table.search($(this).val()).draw();
    });

    $('#quotes-list tbody').on('click', 'tr', function (e) {
        // Si le clic vient d'un bouton d'action, on ne fait rien
        if ($(e.target).closest('.delete, .change').length > 0) {
            return;
        }
        infoQuote(this);
    });


    // Suppression avec confirmation
    $('#quotes-list').on('click', '.delete', function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const quoteId = $(this).data('id');

        Swal.fire({
            title: 'Êtes-vous sûr(e) de vouloir supprimer ce devis ?',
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
                    title: 'Devis supprimé !',
                    html: 'Le devis a été supprimé avec succès.',
                    showConfirmButton: true,
                    confirmButtonText: 'OK',
                    customClass: {
                        confirmButton: 'custom-confirm'
                    }
                }).then(() => {
                    window.location.href = `/business/quote/${quoteId}/delete/`;
                });
            } else if (result.dismiss === Swal.DismissReason.cancel) {
                Swal.fire({
                    icon: 'error',
                    title: 'Suppression annulée',
                    html: 'Aucune modification n\'a été apportée au devis.',
                    showConfirmButton: true,
                    confirmButtonText: 'OK',
                    customClass: {
                        confirmButton: 'custom-confirm'
                    }
                });
            }
        });
    });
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
});
