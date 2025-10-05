
from django.urls import include, path

urlpatterns = [
    path('', include('superapp.urls')),
]