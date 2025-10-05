var moveRightIcon = document.getElementById('move_right');
var moveLeftIcon = document.getElementById('move_left');
var sourceSelect = document.getElementById('aut_ch');
var destinationSelect = document.getElementById('aut_rem');
var addButton = document.getElementById('add');
if (sourceSelect) {
    sourceSelect.addEventListener('change', function () {
        if (sourceSelect.selectedOptions.length > 0) {
            moveRightIcon.style.backgroundColor = 'black';
        } else {
            moveRightIcon.style.backgroundColor = '#4A4A4A';
        }
    });
}
if (destinationSelect) {
    destinationSelect.addEventListener('change', function () {
        if (destinationSelect.selectedOptions.length > 0) {
            moveLeftIcon.style.backgroundColor = 'black';
        } else {
            moveLeftIcon.style.backgroundColor = '#4A4A4A';
        }
    });
}
if (moveRightIcon) {
    moveRightIcon.addEventListener('click', function () {
        var selectedOptions = Array.from(sourceSelect.selectedOptions);
        selectedOptions.forEach(function (option) {
            destinationSelect.appendChild(option);
            option.selected = false; 
        });
        moveRightIcon.style.backgroundColor = '#AFAFAF';
    });
}
if (moveLeftIcon) {
    moveLeftIcon.addEventListener('click', function () {
        var selectedOptions = Array.from(destinationSelect.selectedOptions);
        selectedOptions.forEach(function (option) {
            sourceSelect.appendChild(option);
            option.selected = false; 
        });
        moveLeftIcon.style.backgroundColor = '#AFAFAF';
    });
}
if (addButton) {
    addButton.addEventListener('click', function () {
        Array.from(destinationSelect.options).forEach(function (option) {
            option.selected = true;
        });
    });
}

document.getElementById("change_password").addEventListener("click", function () {
    Swal.fire({
        title: '<span style="color: black; font-size: 20px; font-family: Inter, sans-serif; font-weight: 400; word-wrap: break-word;">Changer le mot de passe</span>',
        html:
            '<input type="password" id="new_password" class="swal2-input custom-input" placeholder="Nouveau mot de passe">' +
            '<input type="password" id="confirm_password" class="swal2-input custom-input" placeholder="Confirmer le mot de passe">',
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Valider',
        cancelButtonText: 'Annuler',
        customClass: {
            confirmButton: 'custom-confirm',
            cancelButton: 'custom-cancel'
        },
        preConfirm: () => {
            const password = document.getElementById('new_password').value;
            const confirm = document.getElementById('confirm_password').value;

            if (!password || !confirm) {
                Swal.showValidationMessage('Les deux champs sont requis.');
                return false;
            }
            if (password !== confirm) {
                Swal.showValidationMessage('Les mots de passe ne correspondent pas.');
                return false;
            }

            return { password, confirm };
        }
    }).then((result) => {
        if (result.isConfirmed) {
            const user_id = document.getElementById('user_id').value;
            const password = result.value.password;

            fetch('/settings/user/password/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': '{{ csrf_token }}'
                },
                body: JSON.stringify({
                    user_id: user_id,
                    password: password
                })
            })
            .then(response => {
                if (response.ok) {
                    Swal.fire('Succès', 'Mot de passe mis à jour.', 'success');
                } else {
                    Swal.fire('Erreur', 'Échec de la mise à jour.', 'error');
                }
            });
        }
    });
});