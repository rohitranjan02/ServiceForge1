package com.serviceforge.controller;

import com.serviceforge.data.SupportNotFoundException;
import com.serviceforge.dto.ApiError;
import com.serviceforge.service.SupportConflictException;
import com.serviceforge.service.SupportForbiddenException;
import jakarta.validation.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@RestControllerAdvice(assignableTypes = SupportController.class)
public class SupportExceptionHandler {
    private static final Logger LOGGER = LoggerFactory.getLogger(SupportExceptionHandler.class);

    @ExceptionHandler(SupportNotFoundException.class)
    public ResponseEntity<ApiError> notFound(SupportNotFoundException exception) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(new ApiError(exception.getMessage()));
    }

    @ExceptionHandler({SupportConflictException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ApiError> conflict(Exception exception) {
        String message = exception instanceof SupportConflictException
                ? exception.getMessage()
                : "A conflicting support record already exists.";
        return ResponseEntity.status(HttpStatus.CONFLICT).body(new ApiError(message));
    }

    @ExceptionHandler(SupportForbiddenException.class)
    public ResponseEntity<ApiError> forbidden(SupportForbiddenException exception) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(new ApiError(exception.getMessage()));
    }

    @ExceptionHandler({IllegalArgumentException.class, ConstraintViolationException.class,
            MethodArgumentNotValidException.class, HttpMessageNotReadableException.class})
    public ResponseEntity<ApiError> badRequest(Exception exception) {
        String message = exception instanceof IllegalArgumentException
                ? exception.getMessage()
                : "Request validation failed.";
        return ResponseEntity.badRequest().body(new ApiError(message));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> unexpected(Exception exception) {
        LOGGER.error("Support request failed; exception type={}", exception.getClass().getName());
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(new ApiError("Support request could not be completed."));
    }
}
