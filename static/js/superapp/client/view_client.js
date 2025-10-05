$(document).ready(function () {
    var table = $('#clients-list').DataTable({
        paging: true,
        searching: true, // on désactive la recherche de base
        ordering: false,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ Clients",
            infoEmpty: "Aucun clients trouvé",
            zeroRecords: "Aucun clients trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Liaison de ton champ de recherche
    $('#search').on('keyup', function () {
        $('#clients-list').DataTable().search($(this).val()).draw();
    });
});


document.addEventListener("DOMContentLoaded", function () {
    const clientsList = document.querySelector('#clients-list');

    if (clientsList) {
        clientsList.addEventListener('click', function (event) {
            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const clientId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer ce client ?',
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
                            title: 'Client supprimé !',
                            html: 'Le client a été supprimé avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm'
                            }
                        }).then(() => {
                            window.location.href = `/business/client/${clientId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Suppression annulée',
                            html: 'Aucune modification n\'a été apportée au client.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm'
                            }
                        });
                    }
                });
            }
        });
    }
});

