# Plan: Convertidor de Imagen a Texto (OCR)

## Objetivo
Extraer texto copiable desde una imagen de documento usando OCR en cliente con muchas señales visuales.

## Alcance del MVP
- Carga y vista previa de la imagen.
- Botón “Extraer texto”.
- Indicador de progreso y mensajes de estado.
- Área de resultado con copiar/descargar.
- Historial de extracciones recientes.

## Flujo de usuario
1. El usuario sube una imagen o la arrastra.
2. Se muestra la vista previa y el botón “Extraer texto” se habilita.
3. Al presionar el botón, se ejecuta Tesseract.js y se actualiza el progreso.
4. El texto detectado queda disponible para copiar, descargar y guardar en historial.

## Requisitos funcionales
- Integrar `Tesseract.js` con worker.
- Replicar progreso y estado en pantalla.
- Soportar español e inglés como idiomas OCR.
- Guardar hasta 5 entradas en historial local.

## Requisitos no funcionales
- Todo el procesamiento debe suceder en el navegador.
- La UI debe permanecer fluida incluso durante OCR.
- No permitir subir imágenes al servidor.

## Criterios de aceptación
- Texto extraído visible y copiable desde una foto legible.
- La barra de progreso avanza desde 0 a 100%.
- Historial permite reutilizar textos previos.

## Tareas
1. Crear la interfaz con paneles de carga y resultados.
2. Configurar Tesseract worker, progreso y estado.
3. Implementar copiar, descarga y manejo de errores.
4. Añadir historial guardado en localStorage.
