package com.serviceforge.service;

public class SupportForbiddenException extends RuntimeException {
    public SupportForbiddenException(String message) {
        super(message);
    }
}
