document.addEventListener('DOMContentLoaded', () => {
    const items = document.querySelectorAll('.subcategorie-item');
    const currency = document.getElementById("currency");
    let currentPage = 1;
    const productsPerPage = 12;
    let currentProducts = [];
    const searchInput = document.getElementById('search');

    function setActiveAndLoad(item) {
        items.forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        const subcategorie_id = item.getAttribute('data-id');
        currentPage = 1;
        loadProducts(subcategorie_id);
    }

    items.forEach(item => {
        item.addEventListener('click', () => {
            setActiveAndLoad(item);
        });
    });

    if (items.length > 0) {
        setActiveAndLoad(items[0]);
    }
    function loadProducts(subcategorie_id) {
        if (!subcategorie_id) return;
        const category_id = document.getElementById('category_id').value;
        fetch(`/salespos/products/${category_id}/${subcategorie_id}/`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => {
            if (!response.ok) throw new Error("Erreur serveur");
            return response.json();
        })
        .then(data => {
            if (data.error) {
                console.error("Erreur:", data.error);
                return;
            }
            currentProducts = data;
            clearProductsDisplay();
            displayPaginatedProducts();
        })
        .catch(error => console.error('Erreur de récupération:', error));
    }
    function clearProductsDisplay() {
        const productContainer = document.getElementById('products-container'); // adapte l'ID à ton HTML
        if (productContainer) {
            productContainer.innerHTML = ''; // vide l'affichage
        }
    }
    function displayPaginatedProducts(filteredProducts = currentProducts) {
        const productsContainer = document.querySelector('.computers-printers');
        productsContainer.innerHTML = '';

        const startIndex = (currentPage - 1) * productsPerPage;
        const endIndex = startIndex + productsPerPage;
        const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

        if (paginatedProducts.length === 0) {
            displayNoResultsMessage();
            return;
        }

        paginatedProducts.forEach(product => {
            const productDiv = document.createElement('div');
            productDiv.classList.add('computer-printer');
            productDiv.innerHTML = `
                <div class="computer-printer-photo">
                    <img src="/static/${product.photo}">
                </div>
                <div class="computer-printer-designation">
                    ${product.designation}
                </div>
                <div class="computer-printer-selling-price">
                    ${product.selling_price} ${currency.value}
                </div>
                <div class="computer-printer-adjust">
                    <div class="adjust-decrease">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                            <path d="M432 256c0 17.7-14.3 32-32 32L48 288c-17.7 0-32-14.3-32-32s14.3-32 32-32l352 0c17.7 0 32 14.3 32 32z"/>
                        </svg>
                    </div>
                    <div class="adjust-input">
                        <input type="number" class="form-control quantity" readonly value="1">
                    </div>
                    <div class="adjust-increase">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                            <path d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"/>
                        </svg>
                    </div>
                </div>
                <button type="button" class="add-cart" data-stock_quantity="${product.stock_quantity}" data-id="${product.id}">
                    Ajoutez
                </button>
            `;

            const addCartButton = productDiv.querySelector('.add-cart');
            if (product.stock_quantity === 0) {
                addCartButton.style.backgroundColor = '#E05447';
                addCartButton.textContent = 'Rupture';
                addCartButton.disabled = true;
            } else if (product.stock_alert < product.stock_quantity) {
                addCartButton.style.backgroundColor = '#3282B4';
            } else {
                addCartButton.style.backgroundColor = '#FF9D00';
            }

            productsContainer.appendChild(productDiv);
        });

        document.querySelectorAll('.adjust-decrease').forEach(button => {
            button.addEventListener('click', () => {
                const input = button.closest('.computer-printer').querySelector('.quantity');
                let val = parseInt(input.value);
                if (val > 0) input.value = val - 1;
            });
        });

        document.querySelectorAll('.adjust-increase').forEach(button => {
            button.addEventListener('click', () => {
                const input = button.closest('.computer-printer').querySelector('.quantity');
                let val = parseInt(input.value);
                input.value = val + 1;
            });
        });

        document.querySelectorAll('.add-cart').forEach(button => {
            button.addEventListener('click', () => {
                const quantityInput = button.closest('.computer-printer').querySelector('.quantity');
                const quantity = parseInt(quantityInput.value);
                const stockQuantity = parseInt(button.getAttribute('data-stock_quantity'));
                const productId = parseInt(button.getAttribute('data-id'));

                if (button.textContent === 'Rupture') {
                    Swal.fire({ icon: 'error', title: 'Produit en rupture de stock', text: 'Désolé, ce produit n\'est plus disponible.' });
                } else if (quantity === 0) {
                    Swal.fire({ icon: 'warning', title: 'Quantité insuffisante', text: 'Veuillez spécifier une quantité avant d\'ajouter le produit au panier.' });
                } else if (quantity > stockQuantity) {
                    Swal.fire({ icon: 'error', title: 'Quantité trop élevée', text: `Vous ne pouvez pas ajouter plus de ${stockQuantity} unités.` });
                } else {
                    fetch(`/salespos/products/${productId}/${quantity}/cart/`, {
                        method: 'GET',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRFToken': '{{ csrf_token }}'
                        },
                        credentials: 'same-origin'
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (!data.error) {
                            fetchCart();
                        }
                    });
                }
            });
        });

        addPaginationControls();
    }

    function addPaginationControls() {
        const paginationContainer = document.querySelector('.pagination');
        paginationContainer.innerHTML = ''; // Nettoyer l'ancien contenu
    
        const totalPages = Math.ceil(currentProducts.length / productsPerPage);
        if (totalPages <= 1) return;
    
        const paginationDiv = document.createElement('div');
        paginationDiv.classList.add('pagination-controls');
    
        const prevBtn = document.createElement('button');
        prevBtn.textContent = 'Précédent';
        prevBtn.disabled = currentPage === 1;
        prevBtn.addEventListener('click', () => {
            currentPage--;
            displayPaginatedProducts();
        });
    
        const nextBtn = document.createElement('button');
        nextBtn.textContent = 'Suivant';
        nextBtn.disabled = currentPage === totalPages;
        nextBtn.addEventListener('click', () => {
            currentPage++;
            displayPaginatedProducts();
        });
    
        paginationDiv.appendChild(prevBtn);
        paginationDiv.appendChild(document.createTextNode(` Page ${currentPage} sur ${totalPages} `));
        paginationDiv.appendChild(nextBtn);
    
        paginationContainer.appendChild(paginationDiv);
    }

    function displayNoResultsMessage() {
        const productsContainer = document.querySelector('.computers-printers');
        productsContainer.innerHTML = '<p>Aucun produit trouvé.</p>';
    }

    searchInput.addEventListener('input', () => {
        const searchValue = searchInput.value.toLowerCase().trim();
        if (searchValue === '') {
            displayPaginatedProducts(); // Si le champ est vide, afficher tous les produits
        } else {
            const filteredProducts = currentProducts.filter(product => 
                product.designation.toLowerCase().includes(searchValue) ||
                product.barcode.toLowerCase().includes(searchValue)
            );

            if (filteredProducts.length === 0) {
                displayNoResultsMessage(); // Afficher un message "Aucun produit trouvé"
            } else {
                if(filteredProducts.length === 1){
                    quantity = 1;
                    filteredProducts.forEach(product => {
                        fetch(`/salespos/products/${product.id}/${quantity}/cart/`, {
                            method: 'GET',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRFToken': '{{ csrf_token }}'
                            },
                            credentials: 'same-origin'
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (!data.error) {
                                fetchCart();
                            }
                        });
                    });
                    
                }
                displayPaginatedProducts(filteredProducts); // Afficher les produits filtrés
            }
        }
    });

    function fetchCart() {
        fetch('/salespos/cart/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(data => {
            const cartWrapper = document.querySelector('.cart-wrapper');
            if (!data.items || data.items.length === 0) {
                cartWrapper.style.display = 'none';
                return;
            } else {
                cartWrapper.style.display = 'flex';
            }

            cartWrapper.innerHTML = '';
            const cartHTML = document.createElement('div');
            cartHTML.classList.add('cart');
            cartHTML.innerHTML = `
                <div class="title-cart">
                    <span>PANIER</span>
                    <div class="btn-cancel" id="cart-cancel">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" class="btn-cancel-icon">
                            <path d="M135.2 17.7L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-7.2-14.3C307.4 6.8 296.3 0 284.2 0L163.8 0c-12.1 0-23.2 6.8-28.6 17.7zM416 128L32 128 53.2 467c1.6 25.3 22.6 45 47.9 45l245.8 0c25.3 0 46.3-19.7 47.9-45L416 128z"/>
                        </svg>
                        <span>Annuler</span>
                    </div>
                </div>
                <div class="quote"><span>${data.viewMode} - Date ${data.date} - ${data.time}</span></div>
            `;
            if (data.client) {
                const clientHTML = document.createElement('div');
                clientHTML.classList.add('cart-client');
                clientHTML.innerHTML = ``;
                const infoHTML = document.createElement('div');
                infoHTML.classList.add('client-item');
                infoHTML.innerHTML = `
                    <div>Nom du client</div>
                    <span>${data.client.first_name} ${data.client.last_name}</span>
                `;
                
                clientHTML.appendChild(infoHTML);

                const phoneHTML = document.createElement('div');
                phoneHTML.classList.add('client-item');
                phoneHTML.innerHTML = `
                    <div>Téléphone</div>
                    <span>${data.client.phone}</span>
                `;
                clientHTML.appendChild(phoneHTML);
                cartHTML.appendChild(clientHTML);
            }
            const gwahanwr = document.createElement('div');
            gwahanwr.classList.add('cart-item-wrapper');
            gwahanwr.innerHTML = `<div class="cart-gwahanwr"></div>`;
            cartHTML.appendChild(gwahanwr);
            data.items.forEach(item => {
                const itemHTML = document.createElement('div');
                itemHTML.classList.add('cart-item');
                itemHTML.innerHTML = `
                    <div class="cart-item-designation">${item.quantity} x ${item.designation}</div>
                    <div class="cart-item-price">
                        <span>${item.total_price} ${currency.value}</span>
                        <div class="btn-decrease ms-1" id="btn-decrease" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M432 256c0 17.7-14.3 32-32 32L48 288c-17.7 0-32-14.3-32-32s14.3-32 32-32l352 0c17.7 0 32 14.3 32 32z"/>
                            </svg>
                        </div>
                        <div class="btn-increase ms-1" id="btn-increase" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"/>
                            </svg>
                        </div>
                        <div class="btn-delete ms-1" id="btn-delete" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M135.2 17.7L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-7.2-14.3C307.4 6.8 296.3 0 284.2 0L163.8 0c-12.1 0-23.2 6.8-28.6 17.7zM416 128L32 128 53.2 467c1.6 25.3 22.6 45 47.9 45l245.8 0c25.3 0 46.3-19.7 47.9-45L416 128z"/>
                            </svg>
                        </div>
                    </div>
                `;
                cartHTML.appendChild(itemHTML);
            });
            if(data.total_amount){
                const totalamountHTML = document.createElement('div');
                totalamountHTML.classList.add('cart-total-amount');
                totalamountHTML.innerHTML = ``;
                const gwahanwr = document.createElement('div');
                gwahanwr.classList.add('cart-item-wrapper');
                gwahanwr.innerHTML = `<div class="cart-gwahanwr"></div>`;
                totalamountHTML.appendChild(gwahanwr);
                const infototalamountHTML = document.createElement('div');
                infototalamountHTML.classList.add('total-amount-item');
                infototalamountHTML.innerHTML = `
                    <div>Sous-total</div>
                    <span>${data.total_amount} ${currency.value}</span>
                `;
                
                totalamountHTML.appendChild(infototalamountHTML);
                cartHTML.appendChild(totalamountHTML);
            }
            if(data.discount){
                const discountHTML = document.createElement('div');
                discountHTML.classList.add('cart-discount');
                discountHTML.innerHTML = ``;
                const infodiscountHTML = document.createElement('div');
                infodiscountHTML.classList.add('discount-item');
                infodiscountHTML.innerHTML = `
                    <div>Rémise</div>
                    <span>${data.discount} ${currency.value}</span>
                `;
                
                discountHTML.appendChild(infodiscountHTML);
                cartHTML.appendChild(discountHTML);
            }
            if(data.total){
                const totalHTML = document.createElement('div');
                totalHTML.classList.add('cart-total');
                totalHTML.innerHTML = ``;
                const infototalHTML = document.createElement('div');
                infototalHTML.classList.add('total-item');
                infototalHTML.innerHTML = `
                    <div>Total</div>
                    <span>${data.total} ${currency.value}</span>
                `;
                
                totalHTML.appendChild(infototalHTML);
                cartHTML.appendChild(totalHTML);
            }
            if(data.date_payment && data.payment_method){

                const paymentmethodHTML = document.createElement('div');
                paymentmethodHTML.classList.add('cart-payment-method');
                paymentmethodHTML.innerHTML = ``;
                const infopaymentmethodHTML = document.createElement('div');
                infopaymentmethodHTML.classList.add('payment-method-item');
                infopaymentmethodHTML.innerHTML = `
                    <div>Le ${data.date_payment} - ${data.payment_method}</div>
                    <span>${data.total} ${currency.value}</span>
                `;
                
                paymentmethodHTML.appendChild(infopaymentmethodHTML);
                cartHTML.appendChild(paymentmethodHTML);
            }
            cartWrapper.appendChild(cartHTML);
            const btnCartHTML = document.createElement('div');
            btnCartHTML.classList.add('btn-cart');
            btnCartHTML.innerHTML = `
                <div class="btn-client" id="client">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" class="btn-icon">
                        <path d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"/>
                    </svg>
                    <span>Client</span>
                </div>
                <div class="btn-client" id="discount">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" class="btn-icon">
                        <path d="M312 24l0 10.5c6.4 1.2 12.6 2.7 18.2 4.2c12.8 3.4 20.4 16.6 17 29.4s-16.6 20.4-29.4 17c-10.9-2.9-21.1-4.9-30.2-5c-7.3-.1-14.7 1.7-19.4 4.4c-2.1 1.3-3.1 2.4-3.5 3c-.3 .5-.7 1.2-.7 2.8c0 .3 0 .5 0 .6c.2 .2 .9 1.2 3.3 2.6c5.8 3.5 14.4 6.2 27.4 10.1l.9 .3s0 0 0 0c11.1 3.3 25.9 7.8 37.9 15.3c13.7 8.6 26.1 22.9 26.4 44.9c.3 22.5-11.4 38.9-26.7 48.5c-6.7 4.1-13.9 7-21.3 8.8l0 10.6c0 13.3-10.7 24-24 24s-24-10.7-24-24l0-11.4c-9.5-2.3-18.2-5.3-25.6-7.8c-2.1-.7-4.1-1.4-6-2c-12.6-4.2-19.4-17.8-15.2-30.4s17.8-19.4 30.4-15.2c2.6 .9 5 1.7 7.3 2.5c13.6 4.6 23.4 7.9 33.9 8.3c8 .3 15.1-1.6 19.2-4.1c1.9-1.2 2.8-2.2 3.2-2.9c.4-.6 .9-1.8 .8-4.1l0-.2c0-1 0-2.1-4-4.6c-5.7-3.6-14.3-6.4-27.1-10.3l-1.9-.6c-10.8-3.2-25-7.5-36.4-14.4c-13.5-8.1-26.5-22-26.6-44.1c-.1-22.9 12.9-38.6 27.7-47.4c6.4-3.8 13.3-6.4 20.2-8.2L264 24c0-13.3 10.7-24 24-24s24 10.7 24 24zM568.2 336.3c13.1 17.8 9.3 42.8-8.5 55.9L433.1 485.5c-23.4 17.2-51.6 26.5-80.7 26.5L192 512 32 512c-17.7 0-32-14.3-32-32l0-64c0-17.7 14.3-32 32-32l36.8 0 44.9-36c22.7-18.2 50.9-28 80-28l78.3 0 16 0 64 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-64 0-16 0c-8.8 0-16 7.2-16 16s7.2 16 16 16l120.6 0 119.7-88.2c17.8-13.1 42.8-9.3 55.9 8.5zM193.6 384c0 0 0 0 0 0l-.9 0c.3 0 .6 0 .9 0z"/>
                    </svg>
                    <span>Réduction</span>
                </div>
                <div class="btn-payment" id="cash-payment">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" class="btn-icon">
                        <path d="M0 112.5L0 422.3c0 18 10.1 35 27 41.3c87 32.5 174 10.3 261-11.9c79.8-20.3 159.6-40.7 239.3-18.9c23 6.3 48.7-9.5 48.7-33.4l0-309.9c0-18-10.1-35-27-41.3C462 15.9 375 38.1 288 60.3C208.2 80.6 128.4 100.9 48.7 79.1C25.6 72.8 0 88.6 0 112.5zM288 352c-44.2 0-80-43-80-96s35.8-96 80-96s80 43 80 96s-35.8 96-80 96zM64 352c35.3 0 64 28.7 64 64l-64 0 0-64zm64-208c0 35.3-28.7 64-64 64l0-64 64 0zM512 304l0 64-64 0c0-35.3 28.7-64 64-64zM448 96l64 0 0 64c-35.3 0-64-28.7-64-64z"/>
                    </svg>
                    <span>Paiement espèces</span>
                </div>
                <div class="btn-payment" id="card-payment">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" class="btn-icon">
                        <path d="M64 32C28.7 32 0 60.7 0 96l0 32 576 0 0-32c0-35.3-28.7-64-64-64L64 32zM576 224L0 224 0 416c0 35.3 28.7 64 64 64l448 0c35.3 0 64-28.7 64-64l0-192zM112 352l64 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-64 0c-8.8 0-16-7.2-16-16s7.2-16 16-16zm112 16c0-8.8 7.2-16 16-16l128 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-128 0c-8.8 0-16-7.2-16-16z"/>
                    </svg>
                    <span>Paiement CB</span>
                </div>
                <div class="btn-payment" id="bank-transfer-payment">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 512" class="btn-icon">
                        <path d="M535 41c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l64 64c4.5 4.5 7 10.6 7 17s-2.5 12.5-7 17l-64 64c-9.4 9.4-24.6 9.4-33.9 0s-9.4-24.6 0-33.9l23-23L384 112c-13.3 0-24-10.7-24-24s10.7-24 24-24l174.1 0L535 41zM105 377l-23 23L256 400c13.3 0 24 10.7 24 24s-10.7 24-24 24L81.9 448l23 23c9.4 9.4 9.4 24.6 0 33.9s-24.6 9.4-33.9 0L7 441c-4.5-4.5-7-10.6-7-17s2.5-12.5 7-17l64-64c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9zM96 64l241.9 0c-3.7 7.2-5.9 15.3-5.9 24c0 28.7 23.3 52 52 52l117.4 0c-4 17 .6 35.5 13.8 48.8c20.3 20.3 53.2 20.3 73.5 0L608 169.5 608 384c0 35.3-28.7 64-64 64l-241.9 0c3.7-7.2 5.9-15.3 5.9-24c0-28.7-23.3-52-52-52l-117.4 0c4-17-.6-35.5-13.8-48.8c-20.3-20.3-53.2-20.3-73.5 0L32 342.5 32 128c0-35.3 28.7-64 64-64zm64 64l-64 0 0 64c35.3 0 64-28.7 64-64zM544 320c-35.3 0-64 28.7-64 64l64 0 0-64zM320 352a96 96 0 1 0 0-192 96 96 0 1 0 0 192z"/>
                    </svg>
                    <span>Paiement Transfert</span>
                </div>
                <div class="btn-payment" id="cheque-payment">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" class="btn-icon">
                        <path d="M64 64C28.7 64 0 92.7 0 128L0 384c0 35.3 28.7 64 64 64l448 0c35.3 0 64-28.7 64-64l0-256c0-35.3-28.7-64-64-64L64 64zm48 160l160 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-160 0c-8.8 0-16-7.2-16-16s7.2-16 16-16zM96 336c0-8.8 7.2-16 16-16l352 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-352 0c-8.8 0-16-7.2-16-16zM376 160l80 0c13.3 0 24 10.7 24 24l0 48c0 13.3-10.7 24-24 24l-80 0c-13.3 0-24-10.7-24-24l0-48c0-13.3 10.7-24 24-24z"/>
                    </svg>
                    <span>Paiement Chèque</span>
                </div>
                <div class="btn-sales-document" id="receipt">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" class="btn-icon">
                        <path d="M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.3-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6s14 12.4 14 21.8l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6L304 471.6l-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L192 471.6l-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM96 144c-8.8 0-16 7.2-16 16s7.2 16 16 16l192 0c8.8 0 16-7.2 16-16s-7.2-16-16-16L96 144zM80 352c0 8.8 7.2 16 16 16l192 0c8.8 0 16-7.2 16-16s-7.2-16-16-16L96 336c-8.8 0-16 7.2-16 16zM96 240c-8.8 0-16 7.2-16 16s7.2 16 16 16l192 0c8.8 0 16-7.2 16-16s-7.2-16-16-16L96 240z"/>
                    </svg>
                    <span>Ticket</span>
                </div>
                <div class="btn-sales-document" id="invoice">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="btn-icon">
                        <path d="M128 0C92.7 0 64 28.7 64 64l0 96 64 0 0-96 226.7 0L384 93.3l0 66.7 64 0 0-66.7c0-17-6.7-33.3-18.7-45.3L400 18.7C388 6.7 371.7 0 354.7 0L128 0zM384 352l0 32 0 64-256 0 0-64 0-16 0-16 256 0zm64 32l32 0c17.7 0 32-14.3 32-32l0-96c0-35.3-28.7-64-64-64L64 192c-35.3 0-64 28.7-64 64l0 96c0 17.7 14.3 32 32 32l32 0 0 64c0 35.3 28.7 64 64 64l256 0c35.3 0 64-28.7 64-64l0-64zM432 248a24 24 0 1 1 0 48 24 24 0 1 1 0-48z"/>
                    </svg>
                    <span>Facture</span>
                </div>
                <div class="btn-sales-document" id="quotation">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" class="btn-icon">
                        <path d="M128 0C92.7 0 64 28.7 64 64l0 96 64 0 0-96 226.7 0L384 93.3l0 66.7 64 0 0-66.7c0-17-6.7-33.3-18.7-45.3L400 18.7C388 6.7 371.7 0 354.7 0L128 0zM384 352l0 32 0 64-256 0 0-64 0-16 0-16 256 0zm64 32l32 0c17.7 0 32-14.3 32-32l0-96c0-35.3-28.7-64-64-64L64 192c-35.3 0-64 28.7-64 64l0 96c0 17.7 14.3 32 32 32l32 0 0 64c0 35.3 28.7 64 64 64l256 0c35.3 0 64-28.7 64-64l0-64zM432 248a24 24 0 1 1 0 48 24 24 0 1 1 0-48z"/>
                    </svg>
                    <span>Divis</span>
                </div>
            `;
            cartWrapper.appendChild(btnCartHTML);
            const cashpaymentButton = document.getElementById('cash-payment');
            cashpaymentButton.addEventListener('click', () => {
                fetchCashPayment();
            });
            const cartcancelButton = document.getElementById('cart-cancel');
            cartcancelButton.addEventListener('click', () => {
                fetchCartCancel();
            });
            const clientButton = document.getElementById('client');
            clientButton.addEventListener('click', () => {
                fetchClients();
            });
            const discountButton = document.getElementById('discount');
            discountButton.addEventListener('click', () => {
                fetchDiscount();
            });
            const cardpaymentButton = document.getElementById('card-payment');
            cardpaymentButton.addEventListener('click', () => {
                fetchCardPayment();
            });
            const banktransferpaymentButton = document.getElementById('bank-transfer-payment');
            banktransferpaymentButton.addEventListener('click', () => {
                fetchBankTransferPayment();
            });
            const chequepaymentButton = document.getElementById('cheque-payment');
            chequepaymentButton.addEventListener('click', () => {
                fetchChequePayment();
            });
            const receiptButton = document.getElementById('receipt');
            receiptButton.addEventListener('click', () => {
                fetchReceipt();
            });
            if (data.viewMode === "Facture") {
                document.getElementById("invoice").style.display = "flex";
                document.getElementById("quotation").style.display = "none";
                const invoiceButton = document.getElementById('invoice');
                invoiceButton.addEventListener('click', () => {
                    fetchInvoice();
                });
            } else if (data.viewMode === "Devis") {
                document.getElementById("invoice").style.display = "none";
                document.getElementById("quotation").style.display = "flex";
                const quotationButton = document.getElementById('quotation');
                quotationButton.addEventListener('click', () => {
                    fetchQuotation();
                });
            }
            document.querySelectorAll('.btn-increase').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    increaseQuantity(id);
                });
            });

            document.querySelectorAll('.btn-decrease').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    decreaseQuantity(id);
                });
            });

            document.querySelectorAll('.btn-delete').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    deleteItem(id);
                });
            });
        });
    }
    fetchCart();
    function fetchInvoice() {
        fetch('/salespos/cart/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
                return;
            }

            const client = data.client || {};
            const company = data.company || {};
            const items = data.items || [];

            let formattedDate = '';
            if (data.date) {
                const [day, month, year] = data.date.split('/');
                const dateObj = new Date(`${year}-${month}-${day}`);
                formattedDate = dateObj.toLocaleDateString('fr-FR', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
                formattedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
            }

            const html = `
            <html>
            <head>
                <meta charset="utf-8">
                <title>Facture</title>
                <style>
                    body {
                        margin: 0;
                        padding: 0;
                        font-family: Arial, sans-serif;
                        font-size: 13px;
                        background: #fff;
                    }

                    .page {
                        margin: auto;
                        padding: 40px;
                        box-sizing: border-box;
                        background: white;
                        position: relative;
                    }

                    .top-row, .info-row, .invoice-info-row {
                        display: flex;
                        justify-content: space-between;
                        margin-bottom: 20px;
                    }

                    .company-info, .client-info {
                        width: 48%;
                        line-height: 1.4;
                    }

                    .company-info div, .client-info div {
                        margin-bottom: 3px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 20px;
                        border: 1px solid #000;
                        table-layout: fixed;
                    }

                    thead {
                        background-color: #22638C !important;
                        color: white;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }

                    th, td {
                        border-width: 1px;
                        border-style: solid;
                        border-color: black;
                        padding: 8px;
                        text-align: left;
                    }

                    .totals-container {
                        width: 40%;
                        float: right;
                        margin-top: 20px;
                        font-size: 14px;
                    }

                    .totals-line {
                        display: flex;
                        justify-content: space-between;
                        margin-bottom: 6px;
                        padding: 6px 8px;
                    }

                    .total-final {
                        background-color: #22638C !important;
                        color: white;
                        font-weight: bold;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }

                    .footer-fixed {
                        position: absolute;
                        bottom: 0;
                        left: 0;
                        right: 0;
                        padding: 10px 40px;
                        font-size: 10px;
                        background: white;
                        box-sizing: border-box;
                    }

                    .clause {
                        font-size: 8px;
                        margin-top: 10px;
                        line-height: 1.4;
                    }

                    @media print {
                        @page {
                            size: A4;
                            margin: 0;
                        }

                        .page {
                            width: 210mm;
                            height: 297mm;
                            page-break-after: always;
                        }

                        table, th, td {
                            border: 1px solid black !important;
                            border-collapse: collapse !important;
                            border-style: solid !important;
                        }

                        thead {
                            background-color: #22638C !important;
                            color: white !important;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }

                        .total-final {
                            background-color: #22638C !important;
                            color: white !important;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }

                        .footer-fixed {
                            font-size: 10px;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="page">
                    <div class="top-row">
                        <div class="logo-container">
                            ${company.logo ? `<img src="/static/${company.logo}" alt="Logo" style="max-height: 100px;">` : ''}
                        </div>
                    </div>

                    <div class="info-row">
                        <div class="company-info">
                            <strong>${company.company_name || ''}</strong>
                            ${company.address_line1 ? `<div>${company.address_line1}</div>` : ''}
                            ${company.address_line2 ? `<div>${company.address_line2}</div>` : ''}
                            ${company.postal_code || company.city ? `<div>${company.postal_code || ''} ${company.city || ''}</div>` : ''}
                            ${company.country ? `<div>${company.country}</div>` : ''}
                            ${company.phone ? `<div>Tél: ${company.phone}</div>` : ''}
                            ${company.email ? `<div>Email: ${company.email}</div>` : ''}
                            ${company.website ? `<div>Site: ${company.website}</div>` : ''}
                            ${company.vat_number ? `<div>N° TVA: ${company.vat_number}</div>` : ''}
                            ${company.siret_number ? `<div>N° SIRET: ${company.siret_number}</div>` : ''}
                            ${company.naf_code ? `<div>Code NAF: ${company.naf_code}</div>` : ''}
                        </div>
                        <div class="client-info">
                            ${client.company_name ? `<strong>${client.company_name}</strong>` : ''}
                            ${client.first_name || client.last_name ? `<div>${client.first_name || ''} ${client.last_name || ''}</div>` : ''}
                            ${client.address_line1 ? `<div>${client.address_line1}${client.address_line2 ? ', ' + client.address_line2 : ''}</div>` : ''}
                            ${client.address_details ? `<div>${client.address_details}</div>` : ''}
                            ${client.postal_code || client.city ? `<div>${client.postal_code || ''} ${client.city || ''}</div>` : ''}
                            ${client.phone ? `<div>Tél: ${client.phone}</div>` : ''}
                            ${client.email ? `<div>Email: ${client.email}</div>` : ''}
                        </div>
                    </div>

                    <div class="invoice-info-row">
                        <div><strong>Facture N°:</strong> ${data.reference || ''}</div>
                        <div><strong>Date:</strong> ${formattedDate}</div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>Désignation</th>
                                <th>Quantité</th>
                                <th>Prix Unitaire</th>
                                <th>Montant</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(item => `
                                <tr>
                                    <td>${item.designation}</td>
                                    <td>${item.quantity}</td>
                                    <td>${item.unit_price} ${company.currency || ''}</td>
                                    <td>${item.total_price} ${company.currency || ''}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    <div class="totals-container">
                        <div class="totals-line">
                            <span>Total TTC :</span>
                            <span>${data.total_amount} ${company.currency || ''}</span>
                        </div>
                        <div class="totals-line">
                            <span>Remise :</span>
                            <span>${data.discount} ${company.currency || ''}</span>
                        </div>
                        <div class="totals-line total-final">
                            <span>Total à payer :</span>
                            <span>${data.total} ${company.currency || ''}</span>
                        </div>
                    </div>
                </div>

                <div class="footer-fixed">
                    <div>
                        <strong>Coordonnées bancaires :</strong> ${company.bank_name || ''}<br>
                        IBAN : ${company.iban || ''}<br>
                        BIC/SWIFT : ${company.bic || ''}
                    </div>

                    <div class="clause">
                        <strong>CLAUSE DE RÉSERVE DE PROPRIÉTÉ :</strong>
                        Conformément à la loi 80.335 du 12 mai 1980, nous réservons la propriété des produits et marchandises jusqu'au paiement intégral. En cas de non-paiement, nous nous réservons le droit de les reprendre.
                        Pénalités de retard : 3 fois le taux légal. Escompte : 0%. Indemnité de recouvrement : 40€.
                    </div>
                </div>
            </body>
            </html>
            `;

            const printWindow = window.open('', '_blank');
            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: "Impossible de charger la facture.",
                confirmButtonText: 'OK'
            });
        });
    }

    function fetchQuotation() {
    fetch('/salespos/cart/', {
        method: 'GET'
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            Swal.fire({
                icon: 'error',
                title: 'Erreur',
                text: data.error,
                confirmButtonText: 'OK'
            });
            return;
        }

        const client = data.client || {};
        const company = data.company || {};
        const items = data.items || [];

        let formattedDate = '';
        if (data.date) {
            const [day, month, year] = data.date.split('/');
            const dateObj = new Date(`${year}-${month}-${day}`);
            formattedDate = dateObj.toLocaleDateString('fr-FR', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
            formattedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
        }

        const html = `
        <html>
        <head>
            <meta charset="utf-8">
            <title>Devis</title>
            <style>
                body {
                    margin: 0;
                    padding: 0;
                    font-family: Arial, sans-serif;
                    font-size: 13px;
                    background: #fff;
                }

                .page {
                    margin: auto;
                    padding: 40px;
                    box-sizing: border-box;
                    background: white;
                    position: relative;
                }

                .top-row, .info-row, .quotation-info-row {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 20px;
                }

                .company-info, .client-info {
                    width: 48%;
                    line-height: 1.4;
                }

                .company-info div, .client-info div {
                    margin-bottom: 3px;
                }

                h1 {
                    text-align: center;
                    font-size: 22px;
                    color: #22638C;
                    margin-bottom: 30px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                    border: 1px solid #000;
                    table-layout: fixed;
                }

                thead {
                    background-color: #22638C !important;
                    color: white;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }

                th, td {
                    border-width: 1px;
                    border-style: solid;
                    border-color: black;
                    padding: 8px;
                    text-align: left;
                }

                .totals-container {
                    width: 40%;
                    float: right;
                    margin-top: 20px;
                    font-size: 14px;
                }

                .totals-line {
                    display: flex;
                    justify-content: space-between;
                    margin-bottom: 6px;
                    padding: 6px 8px;
                }

                .total-final {
                    background-color: #22638C !important;
                    color: white;
                    font-weight: bold;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }

                .footer-fixed {
                    font-size: 10px;
                    margin-top: 30px;
                    text-align: center;
                }

                @media print {
                    @page {
                        size: A4;
                        margin: 0;
                    }

                    .page {
                        width: 210mm;
                        height: 297mm;
                        page-break-after: always;
                    }

                    table, th, td {
                        border: 1px solid black !important;
                        border-collapse: collapse !important;
                        border-style: solid !important;
                    }

                    thead {
                        background-color: #22638C !important;
                        color: white !important;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }

                    .total-final {
                        background-color: #22638C !important;
                        color: white !important;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }

                    .footer-fixed {
                        font-size: 10px;
                    }
                }
            </style>
        </head>
        <body>
            <div class="page">
                <div class="top-row">
                    <div class="logo-container">
                        ${company.logo ? `<img src="/static/${company.logo}" alt="Logo" style="max-height: 100px;">` : ''}
                    </div>
                </div>
                <div class="info-row">
                    <div class="company-info">
                        <strong>${company.company_name || ''}</strong>
                        ${company.address_line1 ? `<div>${company.address_line1}</div>` : ''}
                        ${company.address_line2 ? `<div>${company.address_line2}</div>` : ''}
                        ${company.postal_code || company.city ? `<div>${company.postal_code || ''} ${company.city || ''}</div>` : ''}
                        ${company.country ? `<div>${company.country}</div>` : ''}
                        ${company.phone ? `<div>Tél: ${company.phone}</div>` : ''}
                        ${company.email ? `<div>Email: ${company.email}</div>` : ''}
                    </div>
                    <div class="client-info">
                        ${client.company_name ? `<strong>${client.company_name}</strong>` : ''}
                        ${client.first_name || client.last_name ? `<div>${client.first_name || ''} ${client.last_name || ''}</div>` : ''}
                        ${client.address_line1 ? `<div>${client.address_line1}${client.address_line2 ? ', ' + client.address_line2 : ''}</div>` : ''}
                        ${client.address_details ? `<div>${client.address_details}</div>` : ''}
                        ${client.postal_code || client.city ? `<div>${client.postal_code || ''} ${client.city || ''}</div>` : ''}
                        ${client.phone ? `<div>Tél: ${client.phone}</div>` : ''}
                        ${client.email ? `<div>Email: ${client.email}</div>` : ''}
                    </div>
                </div>

                <div class="quotation-info-row">
                    <div><strong>Réf. Devis:</strong> ${data.reference || ''}</div>
                    <div><strong>Date:</strong> ${formattedDate}</div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>Désignation</th>
                            <th>Quantité</th>
                            <th>Prix Unitaire</th>
                            <th>Montant</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(item => `
                            <tr>
                                <td>${item.designation}</td>
                                <td>${item.quantity}</td>
                                <td>${item.unit_price} ${company.currency || ''}</td>
                                <td>${item.total_price} ${company.currency || ''}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div class="totals-container">
                    <div class="totals-line">
                        <span>Total TTC :</span>
                        <span>${data.total_amount} ${company.currency || ''}</span>
                    </div>
                    <div class="totals-line">
                        <span>Remise :</span>
                        <span>${data.discount} ${company.currency || ''}</span>
                    </div>
                    <div class="totals-line total-final">
                        <span>Total estimé :</span>
                        <span>${data.total} ${company.currency || ''}</span>
                    </div>
                </div>
            </div>
        </body>
        </html>
        `;

        const printWindow = window.open('', '_blank');
        printWindow.document.open();
        printWindow.document.write(html);
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        printWindow.close();
    })
    .catch(error => {
        console.error('Erreur lors du fetch:', error);
        Swal.fire({
            icon: 'error',
            title: 'Erreur réseau',
            text: "Impossible de charger le devis.",
            confirmButtonText: 'OK'
        });
    });
}

    function fetchChequePayment(){
        fetch('/salespos/cheque/payment/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }
    function fetchBankTransferPayment(){
        fetch('/salespos/bank/transfer/payment/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }
    function fetchCardPayment(){
        fetch('/salespos/card/payment/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }
    function fetchCashPayment(){
        fetch('/salespos/cash/payment/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }
    function fetchCartCancel(){
        fetch('/salespos/cart/cancel/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }
    function fetchClients() {
        fetch('/salespos/clients/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(clients => {
            // Création du <select> avec la classe form-select
            const selectHTML = document.createElement('select');
            selectHTML.classList.add('form-select');  // Ajout de la classe form-select
            clients.forEach(client => {
                const option = document.createElement('option');
                option.value = client.id; // Assurez-vous que 'client.id' existe dans votre modèle
                option.textContent = `${client.first_name} ${client.last_name}${client.phone ? ' (' + client.phone + ')' : ''}`;
                selectHTML.appendChild(option);
            });
        
            // Affichage du Swal avec le <select> dans le contenu
            Swal.fire({
                title: 'Sélectionner un client',
                html: selectHTML, // Ajout du select dans le HTML du Swal
                icon: 'info',
                showCancelButton: true,
                confirmButtonText: 'Valider', 
                cancelButtonText: 'Nouveau client', 
            }).then(result => {
                if (result.dismiss === Swal.DismissReason.cancel) {
                    // Si "Nouveau client" est cliqué, ouvrir le formulaire pour ajouter un client
                    showAddClientForm();
                } else if (result.isConfirmed) {
                    const selectedClientId = parseInt(selectHTML.value);
                    if (selectedClientId !== "") {
                        fetch(`/salespos/cart/assign/client/?client_id=${selectedClientId}`, {
                            method: 'GET',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRFToken': '{{ csrf_token }}'
                            },
                            credentials: 'same-origin'
                        })
                        .then(response => response.json())
                        .then(data => {
                            if (data.success) {
                                Swal.fire('Client assigné au panier!', '', 'success').then((result) => {
                                    if (result.isConfirmed) {
                                        fetchCart();
                                    }
                                });                                
                            } else {
                                Swal.fire('Erreur', data.message || 'Impossible d\'assigner le client.', 'error');
                            }
                        })
                        .catch(error => {
                            Swal.fire('Erreur', 'Problème de connexion.', 'error');
                            console.error('Erreur:', error);
                        });
                    }
                } 
            });
        })
        .catch(error => console.error('Erreur de récupération des clients:', error));
    }
    function showAddClientForm() {
        Swal.fire({
            title: 'Ajouter un nouveau client',
            width: '90%',
            customClass: {
                popup: 'swal-wide-popup'
            },
            html: `
                <form id="add-client-form">
                    <div style="display: flex; gap: 30px; flex-wrap: wrap; text-align: left;">
                        <!-- Colonne Identité -->
                        <div style="flex: 1; min-width: 300px;">
                            <h5 style="margin-bottom: 1rem;">Identité du client</h5>

                            <div class="form-group" style="margin-top: 1rem;">
                                <label>Statut :</label><br>
                                <input type="radio" name="status" value="Particulier" id="radio_particulier" checked> Particulier
                                <input type="radio" name="status" value="Professionnel" id="radio_professionnel"> Professionnel
                            </div>

                            <div id="pro-fields" style="display: none; margin-top: 1rem;">
                                <div style="display: flex; gap: 4%; flex-wrap: wrap;">
                                    <input type="text" name="company_name" class="form-control" placeholder="Nom de l'entreprise" style="width: 48%; margin-top: 1rem;">
                                    <input type="text" name="siret_number" class="form-control" placeholder="Numéro SIRET" style="width: 48%; margin-top: 1rem;">
                                    <input type="text" name="vat_number" class="form-control" placeholder="Numéro de TVA" style="width: 48%; margin-top: 1rem;">
                                    <input type="url" name="site_web" class="form-control" placeholder="Site web" style="width: 48%; margin-top: 1rem;">
                                </div>
                            </div>

                            <div style="display: flex; gap: 4%; flex-wrap: wrap;">
                                <input type="text" name="first_name" class="form-control" placeholder="Prénom" required style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="last_name" class="form-control" placeholder="Nom" required style="width: 48%; margin-top: 1rem;">
                                <input type="tel" name="phone1" class="form-control" placeholder="Téléphone" style="width: 48%; margin-top: 1rem;">
                                <input type="email" name="email" class="form-control" placeholder="Email" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="id_number" class="form-control" placeholder="Numéro de pièce d'identité" style="width: 48%; margin-top: 1rem;">
                                <input type="date" name="date_of_birth" class="form-control" placeholder="Date de naissance" style="width: 48%; margin-top: 1rem;">
                            </div>
                        </div>

                        <!-- Colonne Adresse -->
                        <div style="flex: 1; min-width: 300px;">
                            <h5 style="margin-bottom: 1rem;">Adresse de facturation</h5>
                            <div style="display: flex; gap: 4%; flex-wrap: wrap;">
                                <input type="text" name="address_line1" class="form-control" placeholder="Adresse ligne 1" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="address_line2" class="form-control" placeholder="Adresse ligne 2" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="address_details" class="form-control" placeholder="Complément d'adresse" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="postal_code" class="form-control" placeholder="Code postal" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="city" class="form-control" placeholder="Ville" style="width: 48%; margin-top: 1rem;">
                            </div>

                            <!-- Partie ajoutée : Adresse de livraison -->
                            <h5 style="margin-top: 2rem; margin-bottom: 1rem;">Adresse de livraison</h5>
                            <div style="display: flex; gap: 4%; flex-wrap: wrap;">
                                <input type="text" name="delivery_line1" class="form-control" placeholder="Adresse ligne 1" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="delivery_line2" class="form-control" placeholder="Adresse ligne 2" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="delivery_details" class="form-control" placeholder="Complément d'adresse" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="delivery_postal_code" class="form-control" placeholder="Code postal" style="width: 48%; margin-top: 1rem;">
                                <input type="text" name="delivery_city" class="form-control" placeholder="Ville" style="width: 48%; margin-top: 1rem;">
                            </div>
                        </div>

                    </div>
                </form>
            `,
            didOpen: () => {
                const proFields = document.getElementById('pro-fields');
                const radioPro = document.getElementById('radio_professionnel');
                const radioPart = document.getElementById('radio_particulier');

                function toggleProFields() {
                    proFields.style.display = radioPro.checked ? 'block' : 'none';
                }

                radioPro.addEventListener('change', toggleProFields);
                radioPart.addEventListener('change', toggleProFields);
            },
            showCancelButton: true,
            confirmButtonText: 'Ajouter',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const form = document.getElementById('add-client-form');
                const formData = new FormData(form);

                // Champs obligatoires
                const firstName = formData.get('first_name')?.trim();
                const lastName = formData.get('last_name')?.trim();

                if (!firstName || !lastName ) {
                    Swal.showValidationMessage('Veuillez remplir tous les champs requis.');
                    return false;
                }

                // Création de l’objet contenant toutes les valeurs (y compris champs vides)
                const data = {};
                formData.forEach((value, key) => {
                    data[key] = value.trim(); // Trim tous les champs
                });

                // Exemple d'encodage en URL (GET), sinon tu peux utiliser JSON pour POST
                const params = new URLSearchParams(data);

                return fetch('/salespos/clients/add/?' + params.toString(), {
                    method: 'GET',
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        return fetch(`/salespos/cart/assign/client/?client_id=${data.client_id}`, {
                            method: 'GET',
                        })
                        .then(resp => resp.json())
                        .then(assignResult => {
                            if (assignResult.success) {
                                Swal.fire('Client assigné au panier!', '', 'success').then((result) => {
                                    if (result.isConfirmed) {
                                        fetchCart();
                                    }
                                });
                            } else {
                                throw new Error(assignResult.message || 'Erreur assignation panier.');
                            }
                        });
                    } else {
                        Swal.showValidationMessage(data.message || 'Erreur lors de l\'ajout du client.');
                    }
                })
                .catch(error => {
                    Swal.showValidationMessage('Erreur : ' + error.message);
                    console.error('Erreur:', error);
                });
            }

        });
    }


    function fetchDiscount() {
        Swal.fire({
            title: 'Saisir une remise',
            html: `
                <input type="number" step="0.01" name="discount" id="add-discount" class="form-control" placeholder="Montant de la remise" required>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const discountValue = document.getElementById('add-discount').value;
                if (!discountValue || parseFloat(discountValue) < 0) {
                    Swal.showValidationMessage('Veuillez entrer une remise valide.');
                    return false;
                }
                return parseFloat(discountValue);
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const discount = result.value;
                fetch(`/salespos/discount/?discount=${encodeURIComponent(discount)}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Remise appliquée !', '', 'success').then((result) => {
                            if (result.isConfirmed) {
                                fetchCart();
                            }
                        });
                    } else {
                        Swal.fire('Erreur', data.error || 'Une erreur est survenue', 'error');
                    }
                });
            }
        });
    }

    function increaseQuantity(itemId) {
        fetch(`/salespos/cart/increase/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }

    function decreaseQuantity(itemId) {
        fetch(`/salespos/cart/decrease/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }

    function deleteItem(itemId) {
        fetch(`/salespos/cart/delete/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }

    function fetchReceipt() {
        fetch('/salespos/cart/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
                return;
            }

            if (!data.payment_method || data.payment_method.trim() === '') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Validation requise',
                    text: 'Veuillez valider le paiement avant d\'imprimer le reçu.',
                    confirmButtonText: 'OK'
                });
                return;
            }

            const html = `
                <html>
                <head>
                    <title>Ticket de caisse</title>
                    <style>
                        :root {
                            --ticket-width: 58mm;
                        }

                        @media print {
                            html, body {
                                margin: 0;
                                padding: 10px 0 0 0;
                                width: var(--ticket-width);
                                height: auto;
                            }
                            body {
                                font-family: "Courier New", monospace;
                                font-size: 11px;
                                color: #000;
                            }
                        }

                        body {
                            font-family: "Courier New", monospace;
                            font-size: 11px;
                            width: var(--ticket-width);
                            margin: 0;
                            padding: 10px 0 0 0;
                            color: #000;
                            text-align: left;
                        }

                        .center {
                            text-align: center;
                        }

                        .bold {
                            font-weight: bold;
                        }

                        .small-text {
                            font-size: 8px;
                            line-height: 1.2em;
                        }

                        .totals .line {
                            display: flex;
                            justify-content: space-between;
                            font-weight: bold;
                            font-size: 9px;
                            margin-top: 2px;
                        }

                        .line {
                            display: flex;
                            justify-content: space-between;
                            white-space: nowrap;
                        }

                        .item-line {
                            display: flex;
                            justify-content: space-between;
                            align-items: flex-start;
                            margin-bottom: 2px;
                        }

                        .item-name {
                            flex: 1 1 auto;
                            font-size: 8px;
                            line-height: 1.2em;
                            white-space: normal;
                            word-break: break-word;
                            padding-right: 5px;
                        }

                        .item-price {
                            white-space: nowrap;
                            font-size: 8px;
                            line-height: 1.2em;
                        }

                        .small-payment {
                            font-size: 5px;
                            line-height: 1.1em;
                        }
                    </style>
                </head>
                <body>
                    <div class="center bold">${data.company.company_name}</div>
                    ${data.company.address_line1 ? `<div class="center">${data.company.address_line1}</div>` : ''}
                    ${data.company.address_line2 ? `<div class="center">${data.company.address_line2}</div>` : ''}
                    ${data.company.city ? `<div class="center">${data.company.postal_code} ${data.company.city}</div>` : ''}
                    ${data.company.phone ? `<div class="center">Tél: ${data.company.phone}</div>` : ''}
                    <div style="text-align:center;">---------------------------------</div>

                    <div class="small-text">
                        <div class="line"><span>Date :</span><span>${data.date} à ${data.time}</span></div>
                        <div class="line"><span>Référence :</span><span>${data.reference || 'N/A'}</span></div>
                        <div style="text-align:center;">----------------------------------------------</div>

                        ${data.items.map(item => `
                            <div class="item-line">
                                <span class="item-name">${item.designation} x${item.quantity}</span>
                                <span class="item-price">${item.total_price} ${data.company.currency}</span>
                            </div>
                        `).join('')}

                        <div style="text-align:center;">----------------------------------------------</div>
                        <div class="totals">
                            <div class="line"><span>Total brut TTC :</span><span>${data.total_amount} ${data.company.currency}</span></div>
                            <div class="line"><span>Remise :</span><span>${data.discount} ${data.company.currency}</span></div>
                            <div class="line"><span>Total à payer :</span><span>${data.total} ${data.company.currency}</span></div>
                        </div>
                        <div style="text-align:center;">----------------------------------------------</div>
                        ${data.payment_method ? `<div class="center"><span>Le ${data.date_payment} - ${data.payment_method}</span></div>` : ''}
                        <div class="center">Merci pour votre achat !</div>
                    </div>
                </body>
                </html>
            `;

            const printWindow = window.open('', '_blank');
            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        })
        .catch(error => {
            Swal.fire({
                icon: 'error',
                title: 'Erreur',
                text: error,
                confirmButtonText: 'OK'
            });
        });
    }

    const neworderButton = document.getElementById('new_order');
    neworderButton.addEventListener('click', () => {
        newInvoice();
    });

    function newInvoice() {
        fetch('/salespos/new/invoice/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors de la création de la facture :', error);
            Swal.fire({
                title: 'Erreur',
                text: 'Une erreur est survenue lors de l’enregistrement de la commande.',
                icon: 'error',
                confirmButtonText: 'Fermer'
            });
        });
    }

});
