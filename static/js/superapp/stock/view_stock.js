document.addEventListener("DOMContentLoaded", function () {
    let stocks = [];
    const radios = document.querySelectorAll("input[name='filter_stock']");

    radios.forEach(radio => {
        radio.addEventListener("change", function () {
            loadStock(this.value);
        });
    });

    loadStock("all-products");

    function loadStock(filterValue) {
        fetch(`/business/stock/${filterValue}/all/`)
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    stocks = data.stocks;
                    viewTableStock();
                }
            })
            .catch(error => console.error("Error:", error));
    }

    function viewTableStock() {
        // ⚡ Détruire la DataTable si déjà initialisée
        if ($.fn.DataTable.isDataTable('#stocks-list')) {
            $('#stocks-list').DataTable().clear().destroy();
        }

        // Initialiser la DataTable
        let table = $('#stocks-list').DataTable({
            paging: true,
            searching: true,
            ordering: false,
            info: true,
            pageLength: 11,
            lengthChange: false,
            language: {
                info: "Affichage de _START_ à _END_ sur _TOTAL_ stocks",
                infoEmpty: "Aucun stock trouvé",
                zeroRecords: "Aucun stock trouvé",
                paginate: {
                    previous: "Précédent",
                    next: "Suivant"
                }
            }
        });

        $('#search').on('keyup', function () {
            table.search($(this).val()).draw();
        });

        // Ajout des stocks à la DataTable
        stocks.forEach(stock => {
            const totalQuantity = stock.total_quantity || 0;
            const stockAlert = stock.stock_alert || 0;

            let statusClass = "#000000";
            if (totalQuantity === 0) statusClass = "#E05447";
            else if (totalQuantity <= stockAlert) statusClass = "#FF9D00";

            table.row.add([
                `<span class="table-td" style="color:${statusClass}">${stock.date || ''}</span>`,
                `<span class="table-td" style="color:${statusClass}">${stock.product || ''}</span>`,
                `<span class="table-td" style="color:${statusClass}">${stock.reference || ''}</span>`,
                `<span class="table-td" style="color:${statusClass}">${stock.subcategory || ''}</span>`,
                `<span class="table-td" style="color:${statusClass}">${stock.supplier || ''}</span>`,
                `<span class="table-td" style="color:${statusClass}">${totalQuantity}</span>`,
                `<span class="table-td" style="color:${statusClass}">${stockAlert}</span>`,
                `<a href="javascript:void(0)" class="table-td action show-variation" data-id="${stock.id}" style="color:${statusClass}">
                    ${stock.type || ''}
                </a>`,
                ``
            ]);
        });

        // Rafraîchir l’affichage
        table.draw();

        // Ajout des événements sur les liens "variation"
        $('#stocks-list').off("click", ".show-variation").on("click", ".show-variation", function () {
            const stockId = $(this).data("id");
            fetch(`/business/stock/article/${stockId}/get/`)
                .then(res => res.json())
                .then(r => r.success ? show(r.attributes, r.variation) : Swal.fire("Erreur", r.error || "Un problème est survenu", "error"))
                .catch(() => Swal.fire("Erreur", "Impossible de contacter le serveur", "error"));
        });
    }

    function show(attributes, variation) {
        let tbody = "";
        attributes.forEach(attribute => {
            tbody += `
                <tr class="attributs-row">
                    <td class="table-td">${attribute.attribute}</td>
                    <td class="table-td">${attribute.purchase_price || ''}</td>
                    <td class="table-td">${attribute.selling_price || ''}</td>
                    <td class="table-td">${attribute.quantity || ''}</td>
                    <td class="table-td">
                        <a href="${attribute.url || 'javascript:void(0)'}" target="_blank">
                            ${attribute.url || '-'}
                        </a>
                    </td>
                    <td class="table-td"></td>
                </tr>
            `;
        });

        Swal.fire({
            html: `
                <div class="show-variation">
                    <div class="title-show">Variations et attributs de ce produit</div>
                    <div class="title-variation">Nom Variation : <span>${variation}</span></div>
                    <div class="table-responsive">
                        <table class="table" id="attributs-list">
                            <thead class="thead-light">
                                <tr>
                                    <th class="table-th">Nom Attribut</th>
                                    <th class="table-th">Prix d’achat</th>
                                    <th class="table-th">Prix de vente</th>
                                    <th class="table-th">Stock</th>
                                    <th class="table-th">Lien vers le produit</th>
                                    <th class="table-th"></th>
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

                $('#search').on('keyup', function () {
                    table.search($(this).val()).draw();
                });
            }
        });
    }
});
